"""Đọc config.yaml và tính các đường dẫn của dự án."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent


@dataclass
class Config:
    raw: dict

    @property
    def brand(self) -> str:
        return self.raw["brand"]["shirt_text"]

    def path(self, key: str) -> Path:
        p = Path(self.raw["paths"][key])
        return p if p.is_absolute() else ROOT / p

    def country(self, code: str) -> dict:
        for c in self.raw["countries"]:
            if c["code"] == code:
                if c.get("enabled") is False:
                    raise SystemExit(f"Quốc gia '{code}' chưa bật trong config.yaml (enabled: false).")
                return c
        raise SystemExit(f"Không có quốc gia '{code}' trong config.yaml")

    @property
    def render(self) -> dict:
        return self.raw["render"]

    @property
    def audio(self) -> dict:
        return self.raw["audio"]

    @property
    def subtitle(self) -> dict:
        return self.raw["subtitle"]


def load_config() -> Config:
    with open(ROOT / "config.yaml", encoding="utf-8") as f:
        cfg = Config(yaml.safe_load(f))
    # mô hình chạy offline từ thư mục dự án
    os.environ.setdefault("HF_HOME", str(cfg.path("hf_home")))
    os.environ.setdefault("HF_HUB_OFFLINE", "1")
    return cfg


def project_dir(cfg: Config, name: str) -> Path:
    return cfg.path("projects") / name


def output_dir(cfg: Config, name: str, country: str) -> Path:
    return cfg.path("output") / name / country
