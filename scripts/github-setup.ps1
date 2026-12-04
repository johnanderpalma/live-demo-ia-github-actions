<#
.SYNOPSIS
    Configures the GitHub side of the webcast repository (idempotent).

.DESCRIPTION
    - Enables GitHub Pages with "GitHub Actions" as the source.
    - Read-only default GITHUB_TOKEN and no PR approvals by Actions.
    - Environment github-pages: required reviewer + deployments only from main.
    - Ruleset on the default branch: PR required, required checks, no force-push or deletion.
    - Kill switch variable AUDIENCE_ENABLED (created as false).
    - Labels from .github/labels.yml.
    - Live volunteer: invited as a collaborator with Write (personal repos have no teams).
    Single speaker (default): you are the reviewer and "prevent self-review" is OFF, 0 PR approvals.
    Two speakers: pass -SecondReviewer to make them the reviewer, turn prevent self-review ON
    and require 1 approval on pull requests.
    Use -WhatIf to preview every change.

.EXAMPLE
    ./scripts/github-setup.ps1 -WhatIf
    ./scripts/github-setup.ps1
    ./scripts/github-setup.ps1 -Volunteer octocat
    ./scripts/github-setup.ps1 -RemoveVolunteer octocat
#>
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter()]
    [ValidatePattern('^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$')]
    [string]$Repository = 'johnanderpalma/live-demo-ia-github-actions',

    [Parameter()]
    [string]$SecondReviewer,

    [Parameter()]
    [string]$Volunteer,

    [Parameter()]
    [string]$RemoveVolunteer
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Invoke-GitHubApi {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][string]$Method,
        [Parameter(Mandatory)][string]$Path,
        [Parameter()][object]$Body
    )
    $arguments = @('api', '-X', $Method, $Path, '-H', 'Accept: application/vnd.github+json')
    if ($null -ne $Body) {
        $json = $Body | ConvertTo-Json -Depth 10 -Compress
        $result = $json | & gh @arguments --input - 2>&1
    }
    else {
        $result = & gh @arguments 2>&1
    }
    if ($LASTEXITCODE -ne 0) { throw "gh api $Method $Path failed: $result" }
    if ($result) { return ($result | Out-String | ConvertFrom-Json) }
}

# ---------- Volunteer only ----------
if ($RemoveVolunteer) {
    if ($PSCmdlet.ShouldProcess($RemoveVolunteer, 'Remove collaborator')) {
        Invoke-GitHubApi -Method DELETE -Path "repos/$Repository/collaborators/$RemoveVolunteer" | Out-Null
        Write-Host "Removed @$RemoveVolunteer." -ForegroundColor Green
    }
    return
}
if ($Volunteer) {
    if ($PSCmdlet.ShouldProcess($Volunteer, 'Invite collaborator with Write')) {
        Invoke-GitHubApi -Method PUT -Path "repos/$Repository/collaborators/$Volunteer" -Body @{ permission = 'push' } | Out-Null
        Write-Host "Invited @$Volunteer (Write). They must accept the invitation; remove with -RemoveVolunteer." -ForegroundColor Yellow
    }
    return
}

$me = (Invoke-GitHubApi -Method GET -Path 'user').login
$reviewerLogin = if ($SecondReviewer) { $SecondReviewer } else { $me }
$preventSelfReview = [bool]$SecondReviewer
$requiredApprovals = if ($SecondReviewer) { 1 } else { 0 }
Write-Host "==> $Repository · reviewer: @$reviewerLogin · prevent self-review: $preventSelfReview" -ForegroundColor Cyan

# ---------- Actions defaults ----------
if ($PSCmdlet.ShouldProcess('GITHUB_TOKEN', 'Default to read-only, no PR approvals')) {
    Invoke-GitHubApi -Method PUT -Path "repos/$Repository/actions/permissions/workflow" -Body @{
        default_workflow_permissions     = 'read'
        can_approve_pull_request_reviews = $false
    } | Out-Null
    Write-Host '    GITHUB_TOKEN read-only ✓'
}

# ---------- GitHub Pages (source: GitHub Actions) ----------
if ($PSCmdlet.ShouldProcess('GitHub Pages', 'Enable with GitHub Actions as source')) {
    $pages = $null
    try { $pages = Invoke-GitHubApi -Method GET -Path "repos/$Repository/pages" } catch { $pages = $null }
    if ($pages) {
        Invoke-GitHubApi -Method PUT -Path "repos/$Repository/pages" -Body @{ build_type = 'workflow' } | Out-Null
    }
    else {
        Invoke-GitHubApi -Method POST -Path "repos/$Repository/pages" -Body @{ build_type = 'workflow' } | Out-Null
    }
    Write-Host '    GitHub Pages (workflow) ✓'
}

# ---------- Kill switch ----------
$existingVariables = @(& gh variable list --repo $Repository --json name --jq '.[].name')
if ('AUDIENCE_ENABLED' -notin $existingVariables -and $PSCmdlet.ShouldProcess('AUDIENCE_ENABLED', 'Create kill switch (false)')) {
    & gh variable set AUDIENCE_ENABLED --repo $Repository --body 'false'
}

# ---------- Environment github-pages ----------
$reviewerId = (Invoke-GitHubApi -Method GET -Path "users/$reviewerLogin").id
if ($PSCmdlet.ShouldProcess('github-pages', 'Create/update environment with reviewer and main-only policy')) {
    Invoke-GitHubApi -Method PUT -Path "repos/$Repository/environments/github-pages" -Body @{
        reviewers                = @(@{ type = 'User'; id = $reviewerId })
        prevent_self_review      = $preventSelfReview
        deployment_branch_policy = @{ protected_branches = $false; custom_branch_policies = $true }
    } | Out-Null
    $policies = Invoke-GitHubApi -Method GET -Path "repos/$Repository/environments/github-pages/deployment-branch-policies"
    if (-not ($policies.branch_policies | Where-Object name -EQ 'main')) {
        Invoke-GitHubApi -Method POST -Path "repos/$Repository/environments/github-pages/deployment-branch-policies" -Body @{ name = 'main'; type = 'branch' } | Out-Null
    }
    Write-Host '    environment github-pages ✓'
}

# ---------- Ruleset on the default branch ----------
$ruleset = @{
    name          = 'main-protection'
    target        = 'branch'
    enforcement   = 'active'
    conditions    = @{ ref_name = @{ include = @('~DEFAULT_BRANCH'); exclude = @() } }
    # Repository admins (role id 5) can bypass for emergencies only.
    bypass_actors = @(@{ actor_id = 5; actor_type = 'RepositoryRole'; bypass_mode = 'always' })
    rules         = @(
        @{ type = 'deletion' },
        @{ type = 'non_fast_forward' },
        @{
            type       = 'pull_request'
            parameters = @{
                required_approving_review_count   = $requiredApprovals
                dismiss_stale_reviews_on_push     = $true
                require_code_owner_review         = $false
                require_last_push_approval        = $false
                required_review_thread_resolution = $false
            }
        },
        @{
            type       = 'required_status_checks'
            parameters = @{
                strict_required_status_checks_policy = $false
                required_status_checks               = @(
                    @{ context = 'site / Build deck' },
                    @{ context = 'workflows' },
                    @{ context = 'iac' }
                )
            }
        }
    )
}
if ($PSCmdlet.ShouldProcess('main-protection', 'Create/update ruleset')) {
    $existingRuleset = @(Invoke-GitHubApi -Method GET -Path "repos/$Repository/rulesets") | Where-Object name -EQ $ruleset.name
    if ($existingRuleset) {
        Invoke-GitHubApi -Method PUT -Path "repos/$Repository/rulesets/$($existingRuleset.id)" -Body $ruleset | Out-Null
    }
    else {
        Invoke-GitHubApi -Method POST -Path "repos/$Repository/rulesets" -Body $ruleset | Out-Null
    }
    Write-Host '    ruleset main-protection ✓'
}

# ---------- Labels (same source as labels-sync.yml) ----------
$labelsFile = Join-Path $PSScriptRoot '..\.github\labels.yml'
$pattern = '^- \{ name: "?(?<name>[^",]+)"?, color: "(?<color>[0-9a-fA-F]{6})", description: "(?<description>[^"]*)" \}'
foreach ($line in Get-Content -Path $labelsFile) {
    $match = [regex]::Match($line, $pattern)
    if (-not $match.Success) { continue }
    $name = $match.Groups['name'].Value
    if ($PSCmdlet.ShouldProcess($name, 'Create/update label')) {
        & gh label create $name --repo $Repository --color $match.Groups['color'].Value --description $match.Groups['description'].Value --force | Out-Null
    }
}
Write-Host '==> Done.' -ForegroundColor Green
