-- Reset assigned projects to 'proposed' first
UPDATE public.projects SET project_status = 'proposed' WHERE project_status = 'assigned';

-- Update 3 specific projects to 'assigned'
UPDATE public.projects SET project_status = 'assigned' 
WHERE project_code IN ('CER-HR-2026-00003', 'CER-HR-2026-00006', 'CER-HR-2026-00009');