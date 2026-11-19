"""HTTPS cho mạng nội bộ (LAN) — để điện thoại CÀI Woca Studio như ứng dụng (PWA cần HTTPS, trừ localhost).

- Tự tạo một "CA nội bộ" riêng cho máy này (project/_https/ca.crt + ca.key, không rời máy) và chứng chỉ máy chủ cho các IP LAN.
- CA bị GIỚI HẠN TÊN (nameConstraints): chỉ ký được cho IP mạng riêng (10/8, 172.16/12, 192.168/16) và tên giả woca.lan
  → kể cả lộ khóa cũng không giả được trang web thật nào. Người dùng tự quyết có cài ca.crt lên điện thoại hay không.
- Đổi IP máy (khác mạng Wi-Fi) → chứng chỉ máy chủ tự tạo lại (CA giữ nguyên, không phải cài lại trên điện thoại).
"""
from __future__ import annotations

import datetime as dt
import ipaddress
import json
from pathlib import Path

DNS_NAME = "woca.lan"
PRIVATE_NETS = ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"]


def https_dir(cfg) -> Path:
    d = cfg.path("projects") / "_https"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _ca(d: Path):
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import NameOID

    kf, cf = d / "ca.key", d / "ca.crt"
    if kf.exists() and cf.exists():
        key = serialization.load_pem_private_key(kf.read_bytes(), None)
        return key, x509.load_pem_x509_certificate(cf.read_bytes())
    key = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Woca Studio - chung chi noi bo (chi mang LAN)"),
                      x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Woca Studio (may nay)")])
    now = dt.datetime.now(dt.timezone.utc)
    nc = x509.NameConstraints(
        permitted_subtrees=[x509.DNSName(DNS_NAME)] + [x509.IPAddress(ipaddress.ip_network(n)) for n in PRIVATE_NETS],
        excluded_subtrees=None)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(x509.random_serial_number()).not_valid_before(now - dt.timedelta(days=1))
            .not_valid_after(now + dt.timedelta(days=3650))
            .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
            .add_extension(x509.KeyUsage(digital_signature=True, key_cert_sign=True, crl_sign=True, content_commitment=False,
                                         key_encipherment=False, data_encipherment=False, key_agreement=False,
                                         encipher_only=False, decipher_only=False), critical=True)
            .add_extension(nc, critical=True)
            .add_extension(x509.SubjectKeyIdentifier.from_public_key(key.public_key()), critical=False)
            .sign(key, hashes.SHA256()))
    kf.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    cf.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    (d / "ca.der.crt").write_bytes(cert.public_bytes(serialization.Encoding.DER))  # Android/iOS cài dạng DER dễ hơn
    return key, cert


def ensure(cfg, ips: list[str]) -> tuple[Path, Path]:
    """Trả (cert, key) cho máy chủ HTTPS; tạo lại khi danh sách IP đổi hoặc sắp hết hạn."""
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

    d = https_dir(cfg)
    ca_key, ca_cert = _ca(d)
    ips = sorted({ip for ip in ips if _private(ip)})  # CHỈ IP mạng riêng (đúng giới hạn tên của CA)
    meta_f, cf, kf = d / "server.json", d / "server.crt", d / "server.key"
    now = dt.datetime.now(dt.timezone.utc)
    if cf.exists() and kf.exists() and meta_f.exists():
        meta = json.loads(meta_f.read_text(encoding="utf-8"))
        if meta.get("ips") == ips and meta.get("until", 0) > now.timestamp() + 30 * 86400:
            return cf, kf
    key = ec.generate_private_key(ec.SECP256R1())
    until = now + dt.timedelta(days=397)  # trình duyệt chỉ nhận chứng chỉ máy chủ ≤ 398 ngày
    san = [x509.DNSName(DNS_NAME)] + [x509.IPAddress(ipaddress.ip_address(ip)) for ip in ips]
    cert = (x509.CertificateBuilder().subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, ips[0] if ips else DNS_NAME)]))
            .issuer_name(ca_cert.subject).public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now - dt.timedelta(days=1)).not_valid_after(until)
            .add_extension(x509.SubjectAlternativeName(san), critical=False)
            .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
            .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
            .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca_key.public_key()), critical=False)
            .sign(ca_key, hashes.SHA256()))
    kf.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    # gửi kèm CA trong chuỗi để điện thoại đã cài CA xác minh được
    cf.write_bytes(cert.public_bytes(serialization.Encoding.PEM) + ca_cert.public_bytes(serialization.Encoding.PEM))
    meta_f.write_text(json.dumps({"ips": ips, "until": until.timestamp()}), encoding="utf-8")
    return cf, kf


def _private(ip: str) -> bool:
    try:
        a = ipaddress.ip_address(ip)
    except ValueError:
        return False
    return a.version == 4 and any(a in ipaddress.ip_network(n) for n in PRIVATE_NETS)


def ca_der(cfg) -> Path:
    d = https_dir(cfg)
    _ca(d)
    return d / "ca.der.crt"
