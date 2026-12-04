// Bootstrap (run once with your own user): trusts GitHub Actions OIDC tokens on the
// EXISTING user-assigned managed identity and grants it least-privilege roles on the RG.
targetScope = 'resourceGroup'

@description('Name of the existing user-assigned managed identity used by GitHub Actions.')
@minLength(3)
@maxLength(128)
param identityName string

@description('GitHub "owner/repo" exactly as it appears in the OIDC subject claim (case-sensitive).')
param repository string

@description('OIDC subject suffixes to trust. Already existing subjects must be removed by the caller (deploy.ps1 does it).')
param subjects array = [
  'environment:infra'
  'environment:production'
  'environment:preview'
  'environment:audience'
  'pull_request'
  'ref:refs/heads/main'
]

@description('Assign Contributor on the resource group (set to false if the identity already has it).')
param assignContributor bool = true

@description('Assign "Role Based Access Control Administrator" constrained to granting only Storage Blob Data Contributor to this same identity (needed by the Live Wall).')
param assignConstrainedRbacAdmin bool = true

var contributorRoleId = 'b24988ac-6180-42a0-ab88-20f7382dd24c'
var rbacAdminRoleId = 'f58310d9-a9f6-439a-9e8d-f62e7b41a168'
var blobDataContributorRoleId = 'ba92f5b4-2d11-453d-a403-e96b0029c9fe'

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' existing = {
  name: identityName
}

// Federated credentials must be written one at a time on the same identity.
@batchSize(1)
resource federatedCredentials 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2024-11-30' = [
  for subject in subjects: {
    parent: identity
    name: 'gh-${take(replace(replace(replace(subject, ':', '-'), '/', '-'), '_', '-'), 100)}'
    properties: {
      issuer: 'https://token.actions.githubusercontent.com'
      subject: 'repo:${repository}:${subject}'
      audiences: [
        'api://AzureADTokenExchange'
      ]
    }
  }
]

resource contributorAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (assignContributor) {
  name: guid(resourceGroup().id, identity.id, contributorRoleId)
  properties: {
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', contributorRoleId)
    description: 'GitHub Actions (iac template): provision and deploy resources in this RG'
  }
}

// ABAC condition: the identity can only create/delete Storage Blob Data Contributor assignments for itself.
var principalId = identity.properties.principalId
var constrainedCondition = '((!(ActionMatches{\'Microsoft.Authorization/roleAssignments/write\'})) OR (@Request[Microsoft.Authorization/roleAssignments:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {${blobDataContributorRoleId}} AND @Request[Microsoft.Authorization/roleAssignments:PrincipalId] ForAnyOfAnyValues:GuidEquals {${principalId}})) AND ((!(ActionMatches{\'Microsoft.Authorization/roleAssignments/delete\'})) OR (@Resource[Microsoft.Authorization/roleAssignments:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {${blobDataContributorRoleId}} AND @Resource[Microsoft.Authorization/roleAssignments:PrincipalId] ForAnyOfAnyValues:GuidEquals {${principalId}}))'

resource rbacAdminAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (assignConstrainedRbacAdmin) {
  name: guid(resourceGroup().id, identity.id, rbacAdminRoleId)
  properties: {
    principalId: principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', rbacAdminRoleId)
    condition: constrainedCondition
    conditionVersion: '2.0'
    description: 'GitHub Actions (iac template): may only grant Storage Blob Data Contributor to itself'
  }
}

output clientId string = identity.properties.clientId
output tenantId string = identity.properties.tenantId
output principalId string = principalId
output federatedSubjects array = [for (subject, i) in subjects: federatedCredentials[i].properties.subject]

