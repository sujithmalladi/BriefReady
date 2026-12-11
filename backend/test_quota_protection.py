"""Offline checks: no external AI calls and no credentials required."""
import ast
import asyncio
import os
import unittest
from pathlib import Path
from unittest.mock import patch, Mock
import security as s


class QuotaTests(unittest.TestCase):
    def setUp(self):
        for name, value in {
            'ai_minute_limiter': s.RateLimiter(10, 60),
            'ai_daily_limiter': s.RateLimiter(200, 86400),
            'provider_limiters': {'groq': (s.RateLimiter(2,60), s.RateLimiter(3,86400)), 'gemini': (s.RateLimiter(2,60), s.RateLimiter(3,86400))},
            'AI_REQUESTS_PER_CLIENT_PER_DAY': 0,
            'client_limiters': {},
        }.items():
            p = patch.object(s, name, value); p.start(); self.addCleanup(p.stop)

    def test_rolling_window(self):
        r = s.RateLimiter(1, 60)
        with patch.object(s.time, 'monotonic', side_effect=[0, 59, 60]):
            self.assertTrue(r.allow()); self.assertFalse(r.allow()); self.assertTrue(r.allow())

    def test_invalid_config(self):
        with patch.dict(os.environ, {'QUOTA_TEST':'bad'}):
            with self.assertRaises(ValueError): s.env_limit('QUOTA_TEST', 1)

    def test_environment_override(self):
        with patch.dict(os.environ, {'QUOTA_TEST':'200'}):
            self.assertEqual(s.env_limit('QUOTA_TEST', 1), 200)

    def test_daily_limit_blocks_function(self):
        f = Mock(return_value='ok'); s.ai_daily_limiter = s.RateLimiter(1,86400)
        self.assertEqual(s.protected_ai_call(f,'a'),'ok')
        with self.assertRaisesRegex(s.AILimitError,'Daily application'): s.protected_ai_call(f,'b')
        f.assert_called_once_with('a')

    def test_minute_limit_blocks_function(self):
        s.ai_minute_limiter = s.RateLimiter(1,60); f=Mock()
        s.protected_ai_call(f,'a')
        with self.assertRaisesRegex(s.AILimitError,'Temporary AI'): s.protected_ai_call(f,'b')
        self.assertEqual(f.call_count,1)

    def test_busy_blocks_function(self):
        f=Mock(); s.ai_slots.acquire()
        try:
            with self.assertRaisesRegex(s.AILimitError,'busy'): s.protected_ai_call(f,'a')
        finally: s.ai_slots.release()
        f.assert_not_called()

    def test_slot_released_on_failure(self):
        with self.assertRaises(RuntimeError): s.protected_ai_call(Mock(side_effect=RuntimeError),'a')
        self.assertEqual(s.protected_ai_call(lambda x:x,'b'),'b')

    def test_provider_minute_and_fallback_independence(self):
        f=Mock(return_value='ok')
        for _ in range(2): s.protected_provider_call('groq',f, model='test')
        with self.assertRaises(s.AILimitError): s.protected_provider_call('groq',f)
        self.assertEqual(s.protected_provider_call('gemini',f),'ok')
        self.assertEqual(f.call_count,3)

    def test_failed_provider_attempt_counts(self):
        f=Mock(side_effect=RuntimeError)
        for _ in range(2):
            with self.assertRaises(RuntimeError): s.protected_provider_call('groq',f)
        with self.assertRaises(s.AILimitError): s.protected_provider_call('groq',f)
        self.assertEqual(f.call_count,2)

    def test_provider_daily(self):
        s.provider_limiters['groq']=(s.RateLimiter(10,60),s.RateLimiter(1,86400))
        f=Mock(); s.protected_provider_call('groq',f)
        with self.assertRaisesRegex(s.AILimitError,'daily provider'): s.protected_provider_call('groq',f)
        f.assert_called_once()

    def test_optional_client_isolation(self):
        s.AI_REQUESTS_PER_CLIENT_PER_DAY=1
        token=s.client_address.set('client-a')
        try:
            self.assertTrue(s.allow_client()); self.assertFalse(s.allow_client())
        finally: s.client_address.reset(token)
        token=s.client_address.set('client-b')
        try: self.assertTrue(s.allow_client())
        finally: s.client_address.reset(token)

    def test_client_cap_disabled_by_default(self):
        self.assertTrue(all(s.allow_client() for _ in range(100)))
        self.assertEqual(s.client_limiters,{})

    def test_middleware_context_cleanup(self):
        async def run():
            async def app(scope, receive, send): self.assertEqual(s.client_address.get(),'test-peer')
            await s.SecurityMiddleware(app)({'type':'http','method':'GET','client':('test-peer',1)},None,None)
            self.assertIsNone(s.client_address.get())
        asyncio.run(run())

    def test_all_provider_calls_guarded(self):
        for name in ('ai_engine.py','decision_assist.py'):
            tree=ast.parse(Path(__file__).with_name(name).read_text())
            calls=[n for n in ast.walk(tree) if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id=='protected_provider_call']
            self.assertEqual(len(calls),2)
            raw=[n for n in ast.walk(tree) if isinstance(n,ast.Call) and isinstance(n.func,ast.Attribute) and n.func.attr in ('create','generate_content')]
            self.assertEqual(raw,[])

if __name__=='__main__': unittest.main()
