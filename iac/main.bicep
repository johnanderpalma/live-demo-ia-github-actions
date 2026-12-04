// Optional template (not used by the GitHub Pages deployment): Static Web App + Live Wall storage,
// deployed by iac/workflows/iac-deploy.yml as a deployment stack.
// The stack only manages what is declared here; the rest of the shared RG is untouched.
targetScope = 'resourceGroup'

@description('Workload short name used in resource names and tags.')
@minLength(3)
@maxLength(20)
param workload string = 'live-demo'

@description('Static Web Apps is only available in a few regions.')
@allowed([
  'westeurope'
  'centralus'
  'eastus2'
  'westus2'
  'eastasia'
])
param swaLocation string = 'westeurope'

@description('Location for the Live Wall storage account.')
param location string = resourceGroup().location

@description('Name of the existing user-assigned managed identity used by GitHub Actions (writes Live Wall events).')
@minLength(3)
param githubIdentityName string

@description('Tags applied to every resource.')
param tags object = {
  workload: workload
  purpose: 'GitHub Actions live demo'
  lifecycle: 'delete-after-demo'
  managedBy: 'github-actions-deployment-stack'
}

var blobDataContributorRoleId = 'ba92f5b4-2d11-453d-a403-e96b0029c9fe'
var storageAccountName = take('st${replace(workload, '-', '')}${uniqueString(resourceGroup().id, workload)}', 24)
var liveWallContainer = 'livewall'

resource githubIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' existing = {
  name: githubIdentityName
}

// Free SKU: no login, 3 preview environments, enough for the live demo.
module staticSite 'br/public:avm/res/web/static-site:0.9.6' = {
  params: {
    name: 'stapp-${workload}'
    location: swaLocation
    sku: 'Free'
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates: true
    enableTelemetry: false
    tags: tags
  }
}

// Live Wall: an append blob with anonymous read (public, minimal data, deleted after 1 day and on teardown).
module liveWallStorage 'br/public:avm/res/storage/storage-account:0.33.3' = {
  params: {
    name: storageAccountName
    location: location
    kind: 'StorageV2'
    skuName: 'Standard_LRS'
    allowBlobPublicAccess: true
    allowSharedKeyAccess: false
    defaultToOAuthAuthentication: true
    minimumTlsVersion: 'TLS1_2'
    publicNetworkAccess: 'Enabled'
    requireInfrastructureEncryption: true
    enableTelemetry: false
    tags: tags
    blobServices: {
      deleteRetentionPolicyEnabled: false
      containerDeleteRetentionPolicyEnabled: false
      corsRules: [
        {
          // Read-only and data is public anyway; '*' keeps PR preview hostnames working.
          allowedOrigins: [
            '*'
          ]
          allowedMethods: [
            'GET'
            'HEAD'
          ]
          allowedHeaders: [
            'range'
            'if-none-match'
          ]
          exposedHeaders: [
            'content-length'
            'content-range'
            'etag'
          ]
          maxAgeInSeconds: 300
        }
      ]
      containers: [
        {
          name: liveWallContainer
          publicAccess: 'Blob'
        }
      ]
    }
    managementPolicyRules: [
      {
        name: 'delete-livewall-after-1-day'
        enabled: true
        type: 'Lifecycle'
        definition: {
          filters: {
            blobTypes: [
              'appendBlob'
              'blockBlob'
            ]
            prefixMatch: [
              '${liveWallContainer}/'
            ]
          }
          actions: {
            baseBlob: {
              delete: {
                daysAfterModificationGreaterThan: 1
              }
            }
          }
        }
      }
    ]
    roleAssignments: [
      {
        roleDefinitionIdOrName: blobDataContributorRoleId
        principalId: githubIdentity.properties.principalId
        principalType: 'ServicePrincipal'
        description: 'GitHub Actions publishes Live Wall events'
      }
    ]
  }
}

output staticSiteName string = staticSite.outputs.name
output staticSiteUrl string = 'https://${staticSite.outputs.defaultHostname}'
output storageAccountName string = liveWallStorage.outputs.name
output liveWallUrl string = '${liveWallStorage.outputs.serviceEndpoints.blob}${liveWallContainer}/events.ndjson'

