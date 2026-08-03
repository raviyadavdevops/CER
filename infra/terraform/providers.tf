# AWS credentials come from the standard chain (env vars / shared config / SSO)
# in "ses" mode. In "supabase" mode no AWS resources are created, so the
# provider is initialised with dummy creds and all credential/IMDS probing is
# skipped — that way switching to the built-in mailer needs no AWS access.
provider "aws" {
  region = var.aws_region

  skip_credentials_validation = true
  skip_requesting_account_id  = true
  skip_metadata_api_check     = true

  access_key = var.email_provider == "ses" ? null : "mock"
  secret_key = var.email_provider == "ses" ? null : "mock"
}

# The Supabase provider authenticates with a Personal Access Token, read from
# the SUPABASE_ACCESS_TOKEN environment variable (do not hard-code it).
provider "supabase" {}
