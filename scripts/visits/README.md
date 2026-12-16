# 一份心意 · 私人访问日报

服务器侧：将 report.ps1、visits-template.html 放在站点目录以外、仅管理员及系统可写的 visits 目录。以能读取站点日志的账户每 15 分钟运行 report.ps1，默认读取 IIS W3C 站点 1 的日志，输出同目录 visits.html。更换站点时指定 -LogDir 和绝对路径 -OutputFile。仅日志中已有日期可回溯，最多 30 天，起始日期可能非完整自然日。

本机：open-report.ps1 使用已有 SSH 别名 blessings 下载汇总页至脚本所在目录，然后在默认浏览器打开。-CheckOnly 只更新缓存，不打开浏览器。断网时可读已下载的缓存。使用本机桌面快捷方式即可，不需要公网报表地址。请勿将报表、站点日志或 SSH 配置打包进公开站点。

指标口径：
- 北京时间（UTC+8）自然日，入口路径 /、/xmas/、/love/、/popup/、/guide/、/christmas/ 及其 index.html 的 GET 200、304。排除常见爬虫和自动测试、回环地址。
- PV 是入口浏览请求量，不是模板打开、照片上传或下载次数；URL 片段如 #preview=011 不会发送到服务器，同页切换不另计。缓存和自动流量可能造成偏差。
- 当日独立 IP 仅在进程内去重，不等同于人数。汇总页只包含日期和数字，不含地址、UA、查询参数、照片或留言。
- Windows 计划任务名称 Blessings-Visits。检查状态：Get-ScheduledTaskInfo -TaskName Blessings-Visits。停用：Disable-ScheduledTask -TaskName Blessings-Visits。
