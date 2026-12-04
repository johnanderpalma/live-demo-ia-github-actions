interface ImportMetaEnv {
  readonly PUBLIC_GIT_SHA?: string;
  readonly PUBLIC_GIT_REF?: string;
  readonly PUBLIC_RUN_NUMBER?: string;
  readonly PUBLIC_RUN_URL?: string;
  readonly PUBLIC_DEPLOY_ENV?: string;
  readonly PUBLIC_PR_NUMBER?: string;
  readonly PUBLIC_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

