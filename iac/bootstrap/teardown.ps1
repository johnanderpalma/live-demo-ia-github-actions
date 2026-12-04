<#
.SYNOPSIS
    Reverts the bootstrap when the infrastructure is no longer needed: removes the federated credentials and the
    role assignments this repository added to the existing managed identity.

.DESCRIPTION
    Run it AFTER iac/workflows/webcast-teardown.yml (which deletes SWA + Storage).
    The managed identity itself is left exactly as it was before the bootstrap.
    Use -WhatIf to preview.
#>
[CmdletBinding(SupportsShouldProcess, ConfirmImpact = 'High')]
param(
    [Parameter(Mandatory)]
    [string]$SubscriptionId,

    [Parameter(Mandatory)]
    [string]$ResourceGroupName,

    [Parameter(Mandatory)]
    [string]$IdentityName,

    [Parameter(Mandatory)]
    [ValidatePattern('^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$')]
    [string]$Repository
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

& az account set --subscription $SubscriptionId
if ($LASTEXITCODE -ne 0) { throw "Subscription $SubscriptionId is not available. Run 'az login' first." }

$credentials = & az identity federated-credential list --identity-name $IdentityName --resource-group $ResourceGroupName -o json | ConvertFrom-Json
foreach ($credential in @($credentials | Where-Object { $_.subject -like "repo:${Repository}:*" })) {
    if ($PSCmdlet.ShouldProcess($credential.subject, 'Delete federated credential')) {
        & az identity federated-credential delete --name $credential.name --identity-name $IdentityName --resource-group $ResourceGroupName --yes
    }
}

$principalId = & az identity show --name $IdentityName --resource-group $ResourceGroupName --query principalId -o tsv
$scope = & az group show --name $ResourceGroupName --query id -o tsv
$assignments = & az role assignment list --assignee $principalId --scope $scope -o json | ConvertFrom-Json
foreach ($assignment in @($assignments | Where-Object { $_.description -like 'GitHub Actions (iac template)*' })) {
    if ($PSCmdlet.ShouldProcess("$($assignment.roleDefinitionName) on $ResourceGroupName", 'Delete role assignment')) {
        & az role assignment delete --ids $assignment.id
    }
}
Write-Host 'Bootstrap reverted. The managed identity is unchanged otherwise.' -ForegroundColor Green
