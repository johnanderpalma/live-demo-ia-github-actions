<#
.SYNOPSIS
    One-time bootstrap: lets GitHub Actions use the existing managed identity via OIDC.

.DESCRIPTION
    Runs with YOUR Azure user (not from GitHub). It:
      1. Checks the subscription, resource group, region and Azure Policy assignments.
      2. Discovers the existing user-assigned managed identity in the resource group.
      3. Adds the missing federated credentials (environments infra/production/preview/audience,
         pull_request and refs/heads/main) and the least-privilege role assignments.
      4. Prints the GitHub variables to configure (see scripts/github-setup.ps1).
    Use -WhatIf to run an Azure what-if instead of deploying.

.EXAMPLE
    ./iac/bootstrap/deploy.ps1 -SubscriptionId <sub-id> -ResourceGroupName <rg> -Repository <owner>/<repo> -WhatIf
#>
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)]
    [string]$SubscriptionId,

    [Parameter(Mandatory)]
    [string]$ResourceGroupName,

    [Parameter()]
    [string]$IdentityName,

    [Parameter(Mandatory)]
    [ValidatePattern('^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$')]
    [string]$Repository,

    [Parameter()]
    [string[]]$Subject = @(
        'environment:infra',
        'environment:production',
        'environment:preview',
        'environment:audience',
        'pull_request',
        'ref:refs/heads/main'
    )
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Invoke-AzCli {
    [CmdletBinding()]
    param([Parameter(Mandatory, ValueFromRemainingArguments)][string[]]$Arguments)
    $output = & az @Arguments -o json
    if ($LASTEXITCODE -ne 0) { throw "az $($Arguments -join ' ') failed (exit $LASTEXITCODE)." }
    if ($output) { return ($output | Out-String | ConvertFrom-Json) }
}

Write-Host '==> Checking Azure session' -ForegroundColor Cyan
& az account set --subscription $SubscriptionId 2>$null
if ($LASTEXITCODE -ne 0) {
    throw "Subscription $SubscriptionId is not available. Run 'az login --tenant <tenant-id>' first."
}
$account = Invoke-AzCli account show
Write-Host "    Subscription: $($account.name) ($($account.id)) as $($account.user.name)"

$resourceGroup = Invoke-AzCli group show --name $ResourceGroupName
Write-Host "    Resource group: $($resourceGroup.name) in $($resourceGroup.location)"

Write-Host '==> Azure Policy assignments that may affect the deployment' -ForegroundColor Cyan
$policies = Invoke-AzCli policy assignment list --resource-group $ResourceGroupName --disable-scope-strict-match
$policies |
    Where-Object { ($_.displayName + ' ' + $_.name) -match 'public|blob|storage|tag|location|region|static|shared ?key' } |
    ForEach-Object { Write-Host "    - $($_.displayName) [$($_.enforcementMode)]" -ForegroundColor Yellow }
Write-Host '    Review the list above: the Live Wall needs allowBlobPublicAccess=true on its storage account.'

Write-Host '==> Discovering the managed identity' -ForegroundColor Cyan
$identities = @(Invoke-AzCli identity list --resource-group $ResourceGroupName)
if (-not $IdentityName) {
    if ($identities.Count -ne 1) {
        $names = ($identities | ForEach-Object name) -join ', '
        throw "Found $($identities.Count) identities ($names). Pass -IdentityName explicitly."
    }
    $IdentityName = $identities[0].name
}
$identity = $identities | Where-Object name -EQ $IdentityName
if (-not $identity) { throw "Identity '$IdentityName' not found in $ResourceGroupName." }
Write-Host "    Identity: $($identity.name) clientId=$($identity.clientId)"

$existingCredentials = @(Invoke-AzCli identity federated-credential list --identity-name $IdentityName --resource-group $ResourceGroupName)
$existingSubjects = $existingCredentials | ForEach-Object subject
$missingSubjects = @($Subject | Where-Object { "repo:${Repository}:$_" -notin $existingSubjects })
Write-Host "    Federated credentials already present: $($existingCredentials.Count); missing: $($missingSubjects.Count)"

$scope = $resourceGroup.id
$assignments = @(Invoke-AzCli role assignment list --assignee $identity.principalId --scope $scope --include-inherited)
$roles = $assignments | ForEach-Object roleDefinitionName
Write-Host "    Current roles on the RG: $(if ($roles) { $roles -join ', ' } else { 'none' })"
$hasContributor = [bool]($roles | Where-Object { $_ -in 'Contributor', 'Owner' })
$hasRbacAdmin = [bool]($roles | Where-Object { $_ -in 'Role Based Access Control Administrator', 'User Access Administrator', 'Owner' })
if ($roles -contains 'Owner') {
    Write-Warning 'The identity is Owner. Consider reducing it to Contributor + constrained RBAC administrator.'
}

$parameters = @{
    '$schema'      = 'https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#'
    contentVersion = '1.0.0.0'
    parameters     = @{
        identityName                 = @{ value = $IdentityName }
        repository                   = @{ value = $Repository }
        subjects                     = @{ value = $missingSubjects }
        assignContributor            = @{ value = -not $hasContributor }
        assignConstrainedRbacAdmin   = @{ value = -not $hasRbacAdmin }
    }
}
$parametersFile = New-TemporaryFile
try {
    $parameters | ConvertTo-Json -Depth 5 | Set-Content -Path $parametersFile -Encoding utf8
    $template = Join-Path $PSScriptRoot 'main.bicep'
    $deploymentName = "gha-bootstrap-$(Get-Date -Format yyyyMMddHHmmss)"

    if ($PSCmdlet.ShouldProcess("$IdentityName in $ResourceGroupName", 'Add federated credentials and role assignments')) {
        Write-Host '==> Deploying bootstrap' -ForegroundColor Cyan
        $result = Invoke-AzCli deployment group create --name $deploymentName --resource-group $ResourceGroupName --template-file $template --parameters "@$parametersFile"
        $outputs = $result.properties.outputs
        Write-Host '    Done.' -ForegroundColor Green
    }
    else {
        Write-Host '==> What-if (no changes applied)' -ForegroundColor Cyan
        & az deployment group what-if --name $deploymentName --resource-group $ResourceGroupName --template-file $template --parameters "@$parametersFile"
        $outputs = $null
    }
}
finally {
    Remove-Item -Path $parametersFile -Force -ErrorAction SilentlyContinue
}

Write-Host ''
Write-Host '==> Configure these GitHub repository variables:' -ForegroundColor Cyan
$gitHubVariables = [ordered]@{
    AZURE_CLIENT_ID       = $identity.clientId
    AZURE_TENANT_ID       = $account.tenantId
    AZURE_SUBSCRIPTION_ID = $account.id
    AZURE_RESOURCE_GROUP  = $ResourceGroupName
    AZURE_IDENTITY_NAME   = $IdentityName
}
$gitHubVariables.GetEnumerator() | ForEach-Object { Write-Host ("    {0,-22} {1}" -f $_.Key, $_.Value) }
if ($outputs) { Write-Verbose ($outputs | ConvertTo-Json -Depth 5) }
