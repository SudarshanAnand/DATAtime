import tempfile
import unittest
from pathlib import Path

from tools import dashboard_auth


class DashboardAuthTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old_db = dashboard_auth.ACCOUNT_DB
        dashboard_auth.ACCOUNT_DB = Path(self.tmp.name) / "account.sqlite"
        dashboard_auth._FAILED_ATTEMPTS.clear()

    def tearDown(self):
        dashboard_auth.ACCOUNT_DB = self.old_db
        dashboard_auth._FAILED_ATTEMPTS.clear()
        self.tmp.cleanup()

    def test_scrypt_team_login_revocation_and_rate_limit(self):
        self.assertTrue(dashboard_auth.needs_team_setup())
        roster = dashboard_auth.set_team_password("bits-capstone-2026")
        self.assertFalse(dashboard_auth.needs_team_setup())
        self.assertEqual({m["username"] for m in roster}, {"victor", "sruti", "sudarshan", "examiner"})

        # All 3 teammates share the configured team passphrase
        for uname in ("victor", "sruti", "sudarshan"):
            tok, prof = dashboard_auth.authenticate_user(uname, "bits-capstone-2026", client_key="test-ok")
            self.assertTrue(prof["can_import"])
            self.assertIsNotNone(dashboard_auth.validate_session(tok))
            dashboard_auth.revoke_session(tok)
            self.assertIsNone(dashboard_auth.validate_session(tok))

        # Rate limit after 5 failed attempts
        for _ in range(5):
            with self.assertRaises(ValueError):
                dashboard_auth.authenticate_user("victor", "wrong-pass", client_key="brute-ip")
        with self.assertRaises(PermissionError):
            dashboard_auth.authenticate_user("victor", "bits-capstone-2026", client_key="brute-ip")

    def test_change_team_password(self):
        dashboard_auth.set_team_password("initial-pass")
        dashboard_auth.change_team_password("initial-pass", "rotated-pass")
        with self.assertRaises(ValueError):
            dashboard_auth.authenticate_user("sudarshan", "initial-pass", client_key="rotate")
        tok, prof = dashboard_auth.authenticate_user("sudarshan", "rotated-pass", client_key="rotate")
        self.assertEqual(prof["bits_id"], "2023EBCS094")
        self.assertIsNotNone(dashboard_auth.validate_session(tok))

    def test_setup_persists_after_logout_and_examiner_session(self):
        self.assertTrue(dashboard_auth.needs_team_setup())
        dashboard_auth.set_team_password("bits-team-2026")
        team_tok, _ = dashboard_auth.create_session("sudarshan")
        dashboard_auth.revoke_session(team_tok)
        self.assertFalse(dashboard_auth.needs_team_setup())

        ex_tok, ex_prof = dashboard_auth.create_session("examiner")
        self.assertFalse(ex_prof["can_import"])
        dashboard_auth.revoke_session(ex_tok)
        self.assertFalse(dashboard_auth.needs_team_setup())

        re_tok, re_prof = dashboard_auth.authenticate_user("victor", "bits-team-2026", client_key="relogin")
        self.assertTrue(re_prof["can_import"])
        self.assertIsNotNone(dashboard_auth.validate_session(re_tok))


if __name__ == "__main__":
    unittest.main()
