"""breakdown.py must count what is really in a video.

    python -m unittest discover -s tests

ffmpeg makes the clips: flat colours joined with no transition. Needs ffmpeg and ffprobe on PATH.
"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

BREAKDOWN = Path(__file__).resolve().parent.parent / "kit" / "breakdown.py"


def make_clip(path, colours, seconds=1):
    """One flat colour after the other, `seconds` each, 30 fps, vertical."""
    inputs = []
    for colour in colours:
        inputs += ["-f", "lavfi", "-i", f"color=c={colour}:s=216x384:r=30:d={seconds}"]
    joined = "".join(f"[{i}:v]" for i in range(len(colours))) + f"concat=n={len(colours)}:v=1:a=0"
    subprocess.run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", joined, "-pix_fmt", "yuv420p", str(path)], check=True)


def run_breakdown(*args):
    return subprocess.run([sys.executable, str(BREAKDOWN), *map(str, args)], capture_output=True, text=True, encoding="utf-8")


class Breakdown(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)

    def measure(self, colours):
        clip, report = self.folder / "clip.mp4", self.folder / "report.json"
        make_clip(clip, colours)
        done = run_breakdown(clip, "--json", report)
        self.assertEqual(done.returncode, 0, done.stderr)
        return done.stdout, json.loads(report.read_text(encoding="utf-8"))[0]

    def test_three_flat_colours_have_exactly_two_cuts(self):
        printed, result = self.measure(["red", "lime", "blue"])
        self.assertEqual(result["cuts"], [1.0, 2.0])
        self.assertEqual(result["shots"], [1.0, 1.0, 1.0])
        self.assertIn("cuts: 2 ", printed)

    def test_one_flat_colour_has_no_cut_and_no_motion(self):
        _, result = self.measure(["red"])
        self.assertEqual(result["cuts"], [])
        self.assertEqual(result["moves_by_second"], [0.0])

    def test_sheet_is_written_beside_the_video(self):
        clip = self.folder / "clip.mp4"
        make_clip(clip, ["red", "lime", "blue"])
        done = run_breakdown(clip, "--sheet")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertTrue((self.folder / "clip-cuts.png").is_file())

    def test_a_missing_file_is_named(self):
        done = run_breakdown(self.folder / "absent.mp4")
        self.assertNotEqual(done.returncode, 0)
        self.assertIn("absent.mp4", done.stderr)
        self.assertNotIn("Traceback", done.stderr)

    def test_wrong_input_gives_one_line(self):
        text = self.folder / "note.mp4"
        text.write_text("this is not a video", encoding="utf-8")
        for args, message in (([text], "has no video"), ([text, "--json"], "--json needs a file name"), (["--sheet"], "at least one video")):
            with self.subTest(message):
                done = run_breakdown(*args)
                self.assertEqual(done.returncode, 1)
                self.assertIn(message, done.stderr)
                self.assertEqual(len(done.stderr.strip().splitlines()), 1, done.stderr)


if __name__ == "__main__":
    unittest.main()
