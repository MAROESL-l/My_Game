function toast(title) {
  wx.showToast({title, icon:'none', duration:2000});
}
function open(url, replace) {
  const method = replace ? 'redirectTo' : 'navigateTo';
  wx[method]({url, fail() { toast('无法打开页面，请返回后重试'); }});
}
function openGame(id, replace) {
  open('/pages/game/index?id=' + encodeURIComponent(id), replace);
}
function backHome() {
  wx.reLaunch({url:'/pages/home/index'});
}
module.exports = {toast, open, openGame, backHome};
