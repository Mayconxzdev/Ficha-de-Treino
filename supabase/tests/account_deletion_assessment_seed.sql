-- Synthetic fixtures only, after V13 schema.
insert into public.trainer_assessment_requests(coach_id,student_name,token_hash) values
('00000000-0000-4000-8000-000000000001','QA A',repeat('a',64)),
('00000000-0000-4000-8000-000000000002','QA B',repeat('b',64));
