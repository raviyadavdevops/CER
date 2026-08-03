variable "email_provider" {
  description = "The toggle: 'ses' provisions AWS SES and points Supabase Auth SMTP at it; 'supabase' creates no AWS resources and clears SMTP so Supabase uses its built-in mailer."
  type        = string
  default     = "supabase"

  validation {
    condition     = contains(["ses", "supabase"], var.email_provider)
    error_message = "email_provider must be either \"ses\" or \"supabase\"."
  }
}

variable "aws_region" {
  description = "AWS region for SES. Determines the SMTP endpoint email-smtp.<region>.amazonaws.com."
  type        = string
  default     = "ap-southeast-2" # Sydney, matches the Supabase project region
}

variable "supabase_project_ref" {
  description = "Supabase project ref (the 20-char project id)."
  type        = string
  default     = "xxfodfwqwmbsdrvfzryh"
}

variable "sender_email" {
  description = "The From address for outgoing auth emails. Must be a verified SES identity (or fall under a verified domain)."
  type        = string
}

variable "sender_name" {
  description = "Display name shown on outgoing auth emails."
  type        = string
  default     = "Haryana CER Portal"
}

variable "ses_identity_type" {
  description = "'email' verifies just the sender_email (simplest, SES sends a click-to-verify link). 'domain' verifies sender_domain with DKIM (recommended for production)."
  type        = string
  default     = "email"

  validation {
    condition     = contains(["email", "domain"], var.ses_identity_type)
    error_message = "ses_identity_type must be either \"email\" or \"domain\"."
  }
}

variable "sender_domain" {
  description = "Domain to verify when ses_identity_type = 'domain' (e.g. example.gov.in)."
  type        = string
  default     = ""
}

variable "manage_route53" {
  description = "When true (and ses_identity_type = 'domain'), create the DKIM CNAME records in the given Route 53 hosted zone."
  type        = bool
  default     = false
}

variable "route53_zone_id" {
  description = "Route 53 hosted zone id for the sender_domain (required when manage_route53 = true)."
  type        = string
  default     = ""
}

variable "smtp_iam_user_name" {
  description = "Name of the IAM user that holds the SES SMTP sending credentials."
  type        = string
  default     = "haryana-cer-ses-smtp"
}

variable "mailer_autoconfirm" {
  description = "When true, new signups are auto-confirmed (no confirmation email). Kept false for real email verification once SES is live."
  type        = bool
  default     = false
}
