-- GENERATED once by src/db/tools/gen-schema-sql.ts from PLAN.md. Edit by hand from now on.

-- Row-Level Security on every tenant table + generic triggers. See PLAN.md §3A.2, §6.9.

CREATE TRIGGER users_set_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE tenant_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenant_memberships USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER tenant_memberships_tenant_id_immutable BEFORE UPDATE OF tenant_id ON tenant_memberships FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER tenant_memberships_set_updated_at BEFORE UPDATE ON tenant_memberships FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE membership_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON membership_roles USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER membership_roles_tenant_id_immutable BEFORE UPDATE OF tenant_id ON membership_roles FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();



ALTER TABLE access_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON access_tokens USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER access_tokens_tenant_id_immutable BEFORE UPDATE OF tenant_id ON access_tokens FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE files ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON files USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER files_tenant_id_immutable BEFORE UPDATE OF tenant_id ON files FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE tenant_profile ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenant_profile USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER tenant_profile_tenant_id_immutable BEFORE UPDATE OF tenant_id ON tenant_profile FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER tenant_profile_set_updated_at BEFORE UPDATE ON tenant_profile FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON settings USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER settings_tenant_id_immutable BEFORE UPDATE OF tenant_id ON settings FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER settings_set_updated_at BEFORE UPDATE ON settings FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE instructors ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON instructors USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER instructors_tenant_id_immutable BEFORE UPDATE OF tenant_id ON instructors FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER instructors_set_updated_at BEFORE UPDATE ON instructors FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE instructor_vehicle_qualifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON instructor_vehicle_qualifications USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER instructor_vehicle_qualifications_tenant_id_immutable BEFORE UPDATE OF tenant_id ON instructor_vehicle_qualifications FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE instructor_pay_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON instructor_pay_rates USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER instructor_pay_rates_tenant_id_immutable BEFORE UPDATE OF tenant_id ON instructor_pay_rates FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER instructor_pay_rates_set_updated_at BEFORE UPDATE ON instructor_pay_rates FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE shift_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON shift_templates USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER shift_templates_tenant_id_immutable BEFORE UPDATE OF tenant_id ON shift_templates FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE instructor_shift_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON instructor_shift_assignments USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER instructor_shift_assignments_tenant_id_immutable BEFORE UPDATE OF tenant_id ON instructor_shift_assignments FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER instructor_shift_assignments_set_updated_at BEFORE UPDATE ON instructor_shift_assignments FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE instructor_leaves ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON instructor_leaves USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER instructor_leaves_tenant_id_immutable BEFORE UPDATE OF tenant_id ON instructor_leaves FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER instructor_leaves_set_updated_at BEFORE UPDATE ON instructor_leaves FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON vehicles USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER vehicles_tenant_id_immutable BEFORE UPDATE OF tenant_id ON vehicles FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER vehicles_set_updated_at BEFORE UPDATE ON vehicles FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE vehicle_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON vehicle_documents USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER vehicle_documents_tenant_id_immutable BEFORE UPDATE OF tenant_id ON vehicle_documents FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER vehicle_documents_set_updated_at BEFORE UPDATE ON vehicle_documents FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE vehicle_incidents ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON vehicle_incidents USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER vehicle_incidents_tenant_id_immutable BEFORE UPDATE OF tenant_id ON vehicle_incidents FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER vehicle_incidents_set_updated_at BEFORE UPDATE ON vehicle_incidents FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE vehicle_service_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON vehicle_service_records USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER vehicle_service_records_tenant_id_immutable BEFORE UPDATE OF tenant_id ON vehicle_service_records FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER vehicle_service_records_set_updated_at BEFORE UPDATE ON vehicle_service_records FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE fuel_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON fuel_logs USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER fuel_logs_tenant_id_immutable BEFORE UPDATE OF tenant_id ON fuel_logs FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER fuel_logs_set_updated_at BEFORE UPDATE ON fuel_logs FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE vehicle_usage_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON vehicle_usage_logs USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER vehicle_usage_logs_tenant_id_immutable BEFORE UPDATE OF tenant_id ON vehicle_usage_logs FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER vehicle_usage_logs_set_updated_at BEFORE UPDATE ON vehicle_usage_logs FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE traffic_fines ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON traffic_fines USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER traffic_fines_tenant_id_immutable BEFORE UPDATE OF tenant_id ON traffic_fines FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER traffic_fines_set_updated_at BEFORE UPDATE ON traffic_fines FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE enquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON enquiries USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER enquiries_tenant_id_immutable BEFORE UPDATE OF tenant_id ON enquiries FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER enquiries_set_updated_at BEFORE UPDATE ON enquiries FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE enquiry_activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON enquiry_activities USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER enquiry_activities_tenant_id_immutable BEFORE UPDATE OF tenant_id ON enquiry_activities FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE learners ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON learners USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER learners_tenant_id_immutable BEFORE UPDATE OF tenant_id ON learners FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER learners_set_updated_at BEFORE UPDATE ON learners FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE learner_addresses ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON learner_addresses USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER learner_addresses_tenant_id_immutable BEFORE UPDATE OF tenant_id ON learner_addresses FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER learner_addresses_set_updated_at BEFORE UPDATE ON learner_addresses FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE guardians ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON guardians USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER guardians_tenant_id_immutable BEFORE UPDATE OF tenant_id ON guardians FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER guardians_set_updated_at BEFORE UPDATE ON guardians FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE learner_guardians ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON learner_guardians USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER learner_guardians_tenant_id_immutable BEFORE UPDATE OF tenant_id ON learner_guardians FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE learner_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON learner_documents USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER learner_documents_tenant_id_immutable BEFORE UPDATE OF tenant_id ON learner_documents FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER learner_documents_set_updated_at BEFORE UPDATE ON learner_documents FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON courses USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER courses_tenant_id_immutable BEFORE UPDATE OF tenant_id ON courses FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER courses_set_updated_at BEFORE UPDATE ON courses FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE course_price_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON course_price_history USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER course_price_history_tenant_id_immutable BEFORE UPDATE OF tenant_id ON course_price_history FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE course_components ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON course_components USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER course_components_tenant_id_immutable BEFORE UPDATE OF tenant_id ON course_components FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON enrollments USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER enrollments_tenant_id_immutable BEFORE UPDATE OF tenant_id ON enrollments FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER enrollments_set_updated_at BEFORE UPDATE ON enrollments FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER enrollments_bump_version BEFORE UPDATE ON enrollments FOR EACH ROW EXECUTE FUNCTION app.bump_version();

ALTER TABLE enrollment_entitlements ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON enrollment_entitlements USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER enrollment_entitlements_tenant_id_immutable BEFORE UPDATE OF tenant_id ON enrollment_entitlements FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE enrollment_agreements ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON enrollment_agreements USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER enrollment_agreements_tenant_id_immutable BEFORE UPDATE OF tenant_id ON enrollment_agreements FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER enrollment_agreements_set_updated_at BEFORE UPDATE ON enrollment_agreements FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE enrollment_installments ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON enrollment_installments USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER enrollment_installments_tenant_id_immutable BEFORE UPDATE OF tenant_id ON enrollment_installments FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER enrollment_installments_set_updated_at BEFORE UPDATE ON enrollment_installments FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON lessons USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER lessons_tenant_id_immutable BEFORE UPDATE OF tenant_id ON lessons FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER lessons_set_updated_at BEFORE UPDATE ON lessons FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER lessons_bump_version BEFORE UPDATE ON lessons FOR EACH ROW EXECUTE FUNCTION app.bump_version();

ALTER TABLE resource_reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON resource_reservations USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER resource_reservations_tenant_id_immutable BEFORE UPDATE OF tenant_id ON resource_reservations FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE lesson_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON lesson_events USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER lesson_events_tenant_id_immutable BEFORE UPDATE OF tenant_id ON lesson_events FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE class_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON class_sessions USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER class_sessions_tenant_id_immutable BEFORE UPDATE OF tenant_id ON class_sessions FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER class_sessions_set_updated_at BEFORE UPDATE ON class_sessions FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE class_attendances ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON class_attendances USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER class_attendances_tenant_id_immutable BEFORE UPDATE OF tenant_id ON class_attendances FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE disruptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON disruptions USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER disruptions_tenant_id_immutable BEFORE UPDATE OF tenant_id ON disruptions FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER disruptions_set_updated_at BEFORE UPDATE ON disruptions FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE disruption_impacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON disruption_impacts USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER disruption_impacts_tenant_id_immutable BEFORE UPDATE OF tenant_id ON disruption_impacts FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY library_read ON skills FOR SELECT USING (tenant_id IS NULL OR tenant_id = app.current_tenant_id());
CREATE POLICY library_write ON skills FOR ALL USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER skills_tenant_id_immutable BEFORE UPDATE OF tenant_id ON skills FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE lesson_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON lesson_reports USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER lesson_reports_tenant_id_immutable BEFORE UPDATE OF tenant_id ON lesson_reports FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER lesson_reports_set_updated_at BEFORE UPDATE ON lesson_reports FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE lesson_skill_assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON lesson_skill_assessments USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER lesson_skill_assessments_tenant_id_immutable BEFORE UPDATE OF tenant_id ON lesson_skill_assessments FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY library_read ON questions FOR SELECT USING (tenant_id IS NULL OR tenant_id = app.current_tenant_id());
CREATE POLICY library_write ON questions FOR ALL USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER questions_tenant_id_immutable BEFORE UPDATE OF tenant_id ON questions FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER questions_set_updated_at BEFORE UPDATE ON questions FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE question_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY library_read ON question_options FOR SELECT USING (tenant_id IS NULL OR tenant_id = app.current_tenant_id());
CREATE POLICY library_write ON question_options FOR ALL USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER question_options_tenant_id_immutable BEFORE UPDATE OF tenant_id ON question_options FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE practice_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON practice_attempts USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER practice_attempts_tenant_id_immutable BEFORE UPDATE OF tenant_id ON practice_attempts FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE practice_attempt_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON practice_attempt_answers USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER practice_attempt_answers_tenant_id_immutable BEFORE UPDATE OF tenant_id ON practice_attempt_answers FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE licences ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON licences USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER licences_tenant_id_immutable BEFORE UPDATE OF tenant_id ON licences FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER licences_set_updated_at BEFORE UPDATE ON licences FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE licence_journeys ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON licence_journeys USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER licence_journeys_tenant_id_immutable BEFORE UPDATE OF tenant_id ON licence_journeys FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER licence_journeys_set_updated_at BEFORE UPDATE ON licence_journeys FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE licence_journey_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON licence_journey_events USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER licence_journey_events_tenant_id_immutable BEFORE UPDATE OF tenant_id ON licence_journey_events FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE rto_tests ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON rto_tests USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER rto_tests_tenant_id_immutable BEFORE UPDATE OF tenant_id ON rto_tests FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER rto_tests_set_updated_at BEFORE UPDATE ON rto_tests FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE document_sequences ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON document_sequences USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER document_sequences_tenant_id_immutable BEFORE UPDATE OF tenant_id ON document_sequences FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoices USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER invoices_tenant_id_immutable BEFORE UPDATE OF tenant_id ON invoices FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER invoices_set_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER invoices_bump_version BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION app.bump_version();

ALTER TABLE invoice_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoice_lines USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER invoice_lines_tenant_id_immutable BEFORE UPDATE OF tenant_id ON invoice_lines FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON payments USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER payments_tenant_id_immutable BEFORE UPDATE OF tenant_id ON payments FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER payments_set_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE payment_allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON payment_allocations USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER payment_allocations_tenant_id_immutable BEFORE UPDATE OF tenant_id ON payment_allocations FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE credit_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON credit_notes USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER credit_notes_tenant_id_immutable BEFORE UPDATE OF tenant_id ON credit_notes FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON refunds USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER refunds_tenant_id_immutable BEFORE UPDATE OF tenant_id ON refunds FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE payroll_periods ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON payroll_periods USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER payroll_periods_tenant_id_immutable BEFORE UPDATE OF tenant_id ON payroll_periods FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER payroll_periods_set_updated_at BEFORE UPDATE ON payroll_periods FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE payroll_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON payroll_entries USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER payroll_entries_tenant_id_immutable BEFORE UPDATE OF tenant_id ON payroll_entries FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();
CREATE TRIGGER payroll_entries_set_updated_at BEFORE UPDATE ON payroll_entries FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE payroll_entry_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON payroll_entry_lines USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER payroll_entry_lines_tenant_id_immutable BEFORE UPDATE OF tenant_id ON payroll_entry_lines FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON notifications USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER notifications_tenant_id_immutable BEFORE UPDATE OF tenant_id ON notifications FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON push_subscriptions USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER push_subscriptions_tenant_id_immutable BEFORE UPDATE OF tenant_id ON push_subscriptions FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON notification_preferences USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER notification_preferences_tenant_id_immutable BEFORE UPDATE OF tenant_id ON notification_preferences FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON reviews USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER reviews_tenant_id_immutable BEFORE UPDATE OF tenant_id ON reviews FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE outbox_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON outbox_events USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER outbox_events_tenant_id_immutable BEFORE UPDATE OF tenant_id ON outbox_events FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON idempotency_keys USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER idempotency_keys_tenant_id_immutable BEFORE UPDATE OF tenant_id ON idempotency_keys FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON audit_logs USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER audit_logs_tenant_id_immutable BEFORE UPDATE OF tenant_id ON audit_logs FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();

CREATE TRIGGER plans_set_updated_at BEFORE UPDATE ON plans FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

CREATE TRIGGER tenants_set_updated_at BEFORE UPDATE ON tenants FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();


