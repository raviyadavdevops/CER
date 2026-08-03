output "email_provider" {
  description = "Which mailer is currently active."
  value       = var.email_provider
}

output "smtp_host" {
  description = "SES SMTP endpoint (null in supabase mode)."
  value       = local.use_ses ? local.smtp_host : null
}

output "smtp_user" {
  description = "SES SMTP username (the IAM access key id)."
  value       = one(aws_iam_access_key.smtp[*].id)
}

output "smtp_password" {
  description = "SES SMTP password (derived from the IAM secret)."
  value       = one(aws_iam_access_key.smtp[*].ses_smtp_password_v4)
  sensitive   = true
}

output "ses_verification_note" {
  description = "What still needs to happen in SES after apply."
  value = local.use_ses ? (
    var.ses_identity_type == "email"
    ? "Check ${var.sender_email} for an SES verification link and click it. If the SES account is still in sandbox, also verify each recipient address (or request production access)."
    : "Add the DKIM CNAME records to DNS (auto-created if manage_route53=true), then wait for SES to mark the domain verified. Request production access to send to unverified recipients."
  ) : "Built-in Supabase mailer in use; no SES verification required."
}
