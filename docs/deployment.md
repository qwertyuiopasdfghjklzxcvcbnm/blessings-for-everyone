# 静态部署

## 构建产物

```bash
npm ci
npm run build
```

将 `dist/` 全部上传到站点根目录，也支持部署在带路径前缀的子目录。导航和模型 URL 均相对当前页面解析。

- `/`：祝福主页
- `/christmas/`：圣诞树
- `/christmas/standalone.html`：下载时读取的离线模板，不要遗漏
- `/christmas/assets/`：同站点的 HDR、手势模型和 WASM
- `/popup/`：弹窗式祝福编辑器
- `/love/`：34 套原版表白模板的目录、预览与文案定制
- `/love/templates/`：模板资源与 ZIP 下载包，必须完整上传

首次进入圣诞树不下载 AI 模型；开启摄像头时才读取模型，下载礼物时才读取完整离线模板。

模板图库只加载预览图；选中作品时才读取该作品，点击下载时才读取其 ZIP。模板素材合计约 96 MiB，部署目录还包含离线 ZIP，不能只复制模板首页。整个项目仍为静态网站，没有访客照片上传接口。

## Nginx 示例

```nginx
server {
    listen 80;
    server_name _;
    root /var/www/blessings;
    index index.html;

    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    charset utf-8;

    location / {
        try_files $uri $uri/ =404;
    }

    gzip on;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy no-referrer always;
}
```

确认服务器 MIME 表包含 `application/wasm wasm;`。摄像头需要 HTTPS；上面的 HTTP 配置只是静态文件访问示例，不是已完成的 HTTPS 部署。

在公网服务器上还需配置公网网络入口、防火墙 / 安全组和 HTTPS。能否直接通过 IP 提供公网网站、接入要求及证书方案应按实际云平台核对；本仓库不会假定某个供应商一定允许，也不会自动修改服务器。

## 上线前验收

- 打开首页，三条导航都能进入，刷新子页面正常。
- 新访问者圣诞树照片为 0；两台设备之间不出现对方的照片。
- 上传照片后下载 HTML，离线重新打开仍有照片。
- 弹窗标题、收件人、署名和祝福语在下载文件里保持一致。
- 模板库显示 34 套作品；修改标题和文案后下载 ZIP，解压后多页跳转、本地素材及修改文字正常。
- 手机 HTTPS 页面可弹出摄像头授权，预览显示实时视频。
- 浏览器网络面板没有第三方资源请求，也没有照片上传请求。
- 不要把 `.git`、`node_modules`、本地测试下载或私人照片目录复制到站点根目录。
