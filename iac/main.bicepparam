using 'main.bicep'

param workload = 'live-demo'
param swaLocation = 'westeurope'
// Provided by the workflows from the AZURE_IDENTITY_NAME repository variable.
param githubIdentityName = readEnvironmentVariable('AZURE_IDENTITY_NAME', 'set-AZURE_IDENTITY_NAME')

