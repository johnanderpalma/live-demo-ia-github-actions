# `iac/`: plantilla opcional de Azure

> **No se usa en el despliegue actual.** La presentación se publica en GitHub Pages, que no necesita infraestructura. Esta carpeta se conserva como plantilla reutilizable por si en el futuro se quiere desplegar en Azure.

## Qué contiene

| Ruta | Contenido |
| --- | --- |
| `main.bicep` / `main.bicepparam` | Static Web App (Free, con entornos de preview) y Storage Account para un Live Wall, con Azure Verified Modules. Pensado para desplegarse como *deployment stack*. |
| `bootstrap/` | Preparación única con tu usuario: credenciales federadas (OIDC) sobre una managed identity **existente** y roles mínimos en el resource group. Incluye `deploy.ps1` y `teardown.ps1`. |
| `workflows/` | Workflows de referencia, **desactivados** (GitHub solo ejecuta los de `.github/workflows/`): `iac-plan` (what-if comentado en la PR), `iac-deploy` (deployment stack con aprobación), `iac-drift` (detección diaria de cambios manuales) e `iac-teardown`. |
| `workflows/actions/` | Acciones compuestas que usan esos workflows: `swa-target` (token de SWA vía OIDC) y `livewall-publish`. |

No hay ningún identificador de suscripción, tenant, resource group ni repositorio: todo se pasa por parámetros o por variables de GitHub.

## Cómo reutilizarla

1. Bootstrap con tu usuario de Azure:

   ```powershell
   az login --tenant <tenant-id>
   ./iac/bootstrap/deploy.ps1 -SubscriptionId <sub-id> -ResourceGroupName <rg> -Repository <owner>/<repo> -WhatIf
   ./iac/bootstrap/deploy.ps1 -SubscriptionId <sub-id> -ResourceGroupName <rg> -Repository <owner>/<repo>
   ```

2. Crea en el repositorio las **variables** (no secretos) que imprime el script: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP` y `AZURE_IDENTITY_NAME`.
3. Crea los entornos `infra`, `production` y `preview` en GitHub.
4. Activa los workflows:
   - Copia los que necesites de `iac/workflows/` a `.github/workflows/`.
   - Copia las acciones de `iac/workflows/actions/` a `.github/actions/`.
5. Para retirar todo: ejecuta `iac-teardown` y después `./iac/bootstrap/teardown.ps1` con los mismos parámetros.

Las acciones están fijadas por SHA; revisa que sigan actualizadas antes de reutilizarlas.
