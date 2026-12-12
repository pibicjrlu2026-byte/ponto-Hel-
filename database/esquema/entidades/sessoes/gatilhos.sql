-- Sessões: a interface do login precisa ser a do tipo da conta.

CREATE TRIGGER user_sessions_interface
  BEFORE INSERT OR UPDATE OF interface, account_id ON sec.user_sessions
  FOR EACH ROW EXECUTE FUNCTION sec.check_session_interface();
