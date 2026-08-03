# Email infrastructure (AWS SES + Supabase Auth SMTP)

Provisions AWS SES for transactional auth email and toggles the Supabase project
between SES and Supabase's built-in mailer.

## The toggle

A single variable, `email_provider`, drives everything:

| `email_provider` | AWS resources                       | Supabase Auth SMTP                            |
| ---------------- | ----------------------------------- | --------------------------------------------- |
| `ses`            | SES identity + DKIM + IAM SMTP user | points at `email-smtp.<region>.amazonaws.com` |
| `supabase`       | none                                | cleared → built-in (rate-limited) mailer      |

Because Supabase sends auth emails from its own backend, this toggle lives in
infrastructure, not in the app UI. Flip it with `terraform apply`.

## Prerequisites

- Terraform >= 1.6
- A Supabase Personal Access Token in the environment:
  `export SUPABASE_ACCESS_TOKEN=sbp_...`
- **Only for `ses` mode:** AWS credentials with permission to manage SES + IAM
  (e.g. `export AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=...`).
  `supabase` mode needs no AWS credentials.

## Usage

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars   # then edit
terraform init

# Enable SES:
terraform apply -var 'email_provider=ses'

# Switch back to the built-in mailer:
terraform apply -var 'email_provider=supabase'
```

## After enabling SES

1. **Verify the sender.** For `ses_identity_type = "email"`, click the link SES
   mails to `sender_email`. For `"domain"`, publish the DKIM CNAMEs
   (`manage_route53 = true` does this in Route 53) and wait for verification.
2. **Leave the SES sandbox.** New SES accounts can only send to verified
   addresses (200/day). Request production access in the SES console to send to
   real signups. While in sandbox, verify each recipient you test with.

`terraform output smtp_password` reveals the generated SMTP password (sensitive).
State contains secrets — it is gitignored; use a remote backend for team use.
