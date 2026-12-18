import unittest
from unittest.mock import Mock
from chanjing.verify import audio_ready, video_ready, select_voice, select_person
from chanjing.client import ChanjingError, Client, expiry_delay

class Tests(unittest.TestCase):
    def test_expiry_epoch_and_ttl(self):
        self.assertEqual(expiry_delay(3600, 1797560000), 3540)
        self.assertEqual(expiry_delay(1797646400, 1797560000), 86340)
        with self.assertRaises(ValueError):
            expiry_delay(1797559999, 1797560000)
    def test_tts_status_not_inferred(self):
        self.assertFalse(audio_ready({"status":-3}, {}))
        self.assertFalse(audio_ready({"status":9,"full":{}}, {}))
        self.assertTrue(audio_ready({"status":9,"full":{"url":"https://test.example/audio"}}, {}))
        with self.assertRaises(ChanjingError):
            audio_ready({"status":9,"errMsg":"failed"}, {})
    def test_video_status(self):
        for status in ("queued","processing"):
            self.assertFalse(video_ready({"queue_status":status},{}))
        for status in ("failed","other"):
            with self.assertRaises(ChanjingError):
                video_ready({"queue_status":status,"msg":"failure"}, {})
        self.assertTrue(video_ready({"queue_status":"completed","video_url":"https://test.example/video"},{}))
    def test_named_selection(self):
        voice = select_voice([{"id":"a","name":"123"},{"id":"b","name":"自然讲解","lang":"zh"}])
        self.assertEqual(voice["id"],"b")
        p, f = select_person([{"id":"p","name":"主播","figures":[{"type":"portrait","width":1080,"height":1920}]}],voice)
        self.assertEqual(f["height"],1920)
    def test_video_uses_independent_audio(self):
        client = object.__new__(Client)
        client._request = Mock()
        figure={"type":"portrait","width":1080,"height":1920}
        client.create_video("person", figure, "https://test.example/audio")
        args = client._request.call_args.args
        self.assertEqual(args[2]["audio"], {"type":"audio","wav_url":"https://test.example/audio","volume":100})
        self.assertEqual(args[2]["screen_width"],1080)
        self.assertEqual(args[2]["screen_height"],1920)
