# Hướng dẫn Deploy · Day 27 Fusion Audit Workspace

- **URL Production:** https://day27-fusion-audit.pages.dev
- **Cloudflare Account:** `Sao Sáng` (`8a91bf4c5ab60d194ff735b3042bbab4`)
- **D1 Database:** `day27-fusion-audit-db` (`384c1501-d06f-4a8f-9a0a-89601e796448`, region APAC)
- **Pages Project:** `day27-fusion-audit`

## Lệnh cập nhật & Deploy lại
```powershell
python scripts/build_web_manifest.py
cd apps/audit-web
npm run build
$env:CLOUDFLARE_ACCOUNT_ID="8a91bf4c5ab60d194ff735b3042bbab4"
wrangler pages deploy dist --project-name=day27-fusion-audit --branch=main
```

## Bảo mật dữ liệu
- **Không** chứa ảnh `.jpg`, file `.pcd`, `.bin` hay `.zip` trong bundle Pages hoặc GitHub.
- Thành viên import `day27_practice.zip` cục bộ trực tiếp trên trình duyệt; dữ liệu chỉ đọc trong RAM trình duyệt và không upload lên Cloudflare.
- Mã xác thực thành viên (`4 số cuối MSSV` hoặc biến môi trường `MEMBER_CODES_JSON`) được kiểm tra hoàn toàn phía Pages Function (`/api/auth`).
