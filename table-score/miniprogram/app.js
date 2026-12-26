const account = require('./utils/account');
const rooms = require('./utils/rooms');

App({
  onLaunch() {
    account.init(reason => {
      rooms.switchAccount();
      // 清空旧页面栈，避免从返回按钮回到另一个账号的记分草稿。
      wx.reLaunch({
        url:'/pages/mine/index',
        success() {
          const titles = {login:'微信登录成功',logout:'已退出登录',expired:'登录已过期，请重新登录'};
          wx.showToast({title:titles[reason],icon:'none'});
        }
      });
    });
  },
  onShow() {
    account.refresh();
    rooms.onShow();
  },
  onHide() {
    rooms.onHide();
  }
});
