# Supabase Auth SMTP toggle.
#
# email_provider = "ses"      -> point Supabase Auth at the SES SMTP endpoint.
# email_provider = "supabase" -> clear the SMTP fields so Supabase uses its
#                                built-in (rate-limited) mailer.

locals {
  smtp_host = "email-smtp.${var.aws_region}.amazonaws.com"

  ses_auth = {
    smtp_host        = local.smtp_host
    smtp_port        = 587
    smtp_user        = one(aws_iam_access_key.smtp[*].id)
    smtp_pass        = one(aws_iam_access_key.smtp[*].ses_smtp_password_v4)
    smtp_sender_name = var.sender_name
    smtp_admin_email = var.sender_email
  }

  # Empty strings clear the custom SMTP config -> Supabase falls back to built-in.
  builtin_auth = {
    smtp_host        = ""
    smtp_port        = ""
    smtp_user        = ""
    smtp_pass        = ""
    smtp_sender_name = ""
    smtp_admin_email = ""
  }

  auth_config = merge(
    { mailer_autoconfirm = var.mailer_autoconfirm },
    local.use_ses ? local.ses_auth : local.builtin_auth,
  )
}

resource "supabase_settings" "this" {
  project_ref = var.supabase_project_ref
  auth        = jsonencode(local.auth_config)
}
