# AWS SES resources — only created when email_provider = "ses".

locals {
  use_ses = var.email_provider == "ses"
}

# --- Sender identity -------------------------------------------------------

# Option A: verify a single email address (SES emails a confirmation link).
resource "aws_ses_email_identity" "sender" {
  count = local.use_ses && var.ses_identity_type == "email" ? 1 : 0
  email = var.sender_email
}

# Option B: verify a whole domain + DKIM (recommended for production).
resource "aws_ses_domain_identity" "sender" {
  count  = local.use_ses && var.ses_identity_type == "domain" ? 1 : 0
  domain = var.sender_domain
}

resource "aws_ses_domain_dkim" "sender" {
  count  = local.use_ses && var.ses_identity_type == "domain" ? 1 : 0
  domain = aws_ses_domain_identity.sender[0].domain
}

# Optional: publish the three DKIM CNAME records in Route 53.
resource "aws_route53_record" "dkim" {
  count   = local.use_ses && var.ses_identity_type == "domain" && var.manage_route53 ? 3 : 0
  zone_id = var.route53_zone_id
  name    = "${element(aws_ses_domain_dkim.sender[0].dkim_tokens, count.index)}._domainkey.${var.sender_domain}"
  type    = "CNAME"
  ttl     = 600
  records = ["${element(aws_ses_domain_dkim.sender[0].dkim_tokens, count.index)}.dkim.amazonses.com"]
}

# --- SMTP credentials ------------------------------------------------------
# SES SMTP auth is an IAM user whose secret key is converted to an SMTP
# password. Terraform derives the region-specific password natively via
# aws_iam_access_key.ses_smtp_password_v4.

resource "aws_iam_user" "smtp" {
  count = local.use_ses ? 1 : 0
  name  = var.smtp_iam_user_name
  path  = "/ses/"
}

resource "aws_iam_user_policy" "smtp" {
  count = local.use_ses ? 1 : 0
  name  = "ses-send"
  user  = aws_iam_user.smtp[0].name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["ses:SendRawEmail", "ses:SendEmail"]
      Resource = "*"
    }]
  })
}

resource "aws_iam_access_key" "smtp" {
  count = local.use_ses ? 1 : 0
  user  = aws_iam_user.smtp[0].name
}
