terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.40"
    }
    supabase = {
      source  = "supabase/supabase"
      version = ">= 1.0"
    }
  }
}
