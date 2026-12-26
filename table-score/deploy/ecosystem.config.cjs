// PM2 部署配置 —— 同桌记分(table-score)
//
// 使用方法:
// 1. 服务器上安装 Node.js 24+ 和 pm2:
//      npm install -g pm2
// 2. 把 table-score 项目目录上传到服务器,放到和这个文件里路径一致的位置
//    (或者把 cwd 改成实际路径)
// 3. 在 table-score 目录下执行:
//      pm2 start deploy/ecosystem.config.cjs
// 4. 保存进程列表,并设置开机自启:
//      pm2 save
//      pm2 startup       # 按提示执行它输出的那条 sudo 命令
// 5. 常用管理命令:
//      pm2 status
//      pm2 logs table-score
//      pm2 restart table-score
//      pm2 stop table-score

module.exports = {
  apps: [
    {
      name: 'table-score',
      script: 'server.mjs',
      // TODO: 如果在别的目录执行 pm2 start,把 cwd 改成项目的实际绝对路径
      cwd: __dirname + '/..',
      interpreter: 'node',
      instances: 1, // server.mjs 里房间状态存在进程内存里(长轮询),不要开多实例/cluster 模式
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_restarts: 10,
      env: {
        PORT: 4187,
        HOST: '0.0.0.0',
        // 数据库放在持久化路径,不要用默认家目录,方便备份和迁移
        ROOM_DB: __dirname + '/data/tongzhuo-rooms.sqlite',
        // 如果反向代理会转发真实客户端 IP(例如 Nginx 设置了 X-Real-IP),打开下一行
        // TRUST_PROXY: '1',
      },
    },
  ],
};
