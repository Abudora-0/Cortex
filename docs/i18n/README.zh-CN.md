<div align="center">

# Cortex

**面向拉合尔 UET 学生：LMS 成绩、课表和 GPA 集中在一处。**

[在线应用](https://cortexlms.vercel.app/)

[English](../../README.md) · [اردو](README.ur.md) · [हिन्दी](README.hi.md) · 简体中文 · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md)

</div>

## 功能

- 显示官方 OBE 成绩、每学期 GPA、累计 CGPA 和学位完成进度。
- GPA Lab：为尚未出分的课程试填分数，或添加未来课程，查看 CGPA 会变成多少。
- 计算器：计算多个学期的 GPA，把新课程并入现有记录，并算出达到目标 CGPA 需要什么成绩。
- 数据读取已用真实的 LMS 账号验证。扩展的弹出窗口尚未在 Chrome 中实际试过。
- 作业、待办、笔记和教师通讯录。如果站点启用了 Google Classroom，课程作业会同步过来，但仍需在 Classroom 中提交。
- 考勤：次数随 LMS 同步导入，也可以自己记录。Cortex 对照 75% 的要求显示出勤率和还能缺几节课。
- Drive：以只读方式浏览学校的 Google Drive 文件夹。
- 六种主题色、浅色和深色模式、手机布局，并可添加到主屏幕。

## 连接 LMS

LMS 登录页有 "I'm not a robot" 验证，服务器无法代你登录。Cortex 从你自己已登录的浏览器读取数据，不会看到也不会保存你的 LMS 密码。

### 浏览器扩展（笔记本或台式机）

1. 在 Cortex 中打开 Settings，点击 Download Cortex Connect，解压下载的文件。
2. 打开 `chrome://extensions`(或 `edge://extensions`)，开启开发者模式，点击 Load unpacked，选择 `cortex-connect` 文件夹。
3. 重新加载 Settings 页面，点击 Connect LMS。

会弹出一个小的 LMS 窗口。登录并勾选验证码后，同步自动进行，完成后窗口关闭。

### 书签脚本（手机，或不想安装任何东西）

在 Settings 中复制 Cortex Sync 书签。登录 LMS 后运行该书签。它从 Cortex 加载同步脚本，以后的修复无需重新添加书签。

### 同步内容

个人资料、带等级和任课教师的成绩、课程大纲、本学期课程、考勤和每周课表。等级按学校给出的原样保存，因为 UET 实行相对评分，同一百分数可能对应不同等级。

同步只替换来自 LMS 的数据。你手动添加的课程、课次和笔记保持不变，你改过的课程大纲也不会被覆盖。

需要了解的限制：

- 老师开始登记后才会有考勤数据。此后同步会覆盖你为该课程手动记录的次数。
- 课表默认第 1 节 8:00 开始，每节 1 小时，除非 LMS 给出了具体时间。
- 扩展和课表导入只用虚构数据测试过，尚未用真实的 LMS 账号测试。

## 从系里的 PDF 导入课表

在 Schedule 页面选择系里的课表 PDF，再选择你的班级。Cortex 只添加你这个班的课程，带教室和教师姓名，手动添加的课保持不变。文件在你自己的设备上读取，手机上也可以用。解析器是按 UET 系级课表的版式编写的。

## 本地运行

```bash
npm install
cp .env.example .env
npm run dev        # http://localhost:3001
```

在 `.env` 中设置 `AUTH_SECRET`(可用 `npx auth secret` 生成)。数据库是本地 SQLite 文件。在 `npm run dev` 下只用邮箱即可登录。Google 登录、Drive、低内存运行方式和部署方法见[英文 README](../../README.md#running-it-locally)。

## 许可证

© 2026 Muhammad Abdullah。保留所有权利。你可以阅读代码并供个人使用运行。发布或出售需要书面许可。见 [LICENSE](../../LICENSE)。
