/**
 * 文章页
 */



/** 文章页交互：分享海报、打赏弹窗、目录折叠 */

import dialogTools from './dialog.js';

export default function () {
  sharePosterInit();
  coinInit();
  tocInit();
}


/**
 * 海报生成
 * qrcode.js / html2canvas.js 在点击「生成海报」时按需加载（见 footer.ejs 说明），
 * 首屏不再下载这两个库。
 */
function sharePosterInit() {
  var qrcodeSelector = document.getElementById("qrcode");
  if(!qrcodeSelector) { return; }

  var shareSelector = document.querySelector('.share-poster');
  var shareDialog = document.querySelector('#share-dialog');
  if(!shareSelector || !shareDialog){ return; }
  dialogTools.registerDialog(shareDialog);

  var libCache = {};
  function loadScriptOnce(src) {
    if (!libCache[src]) {
      libCache[src] = new Promise(function(resolve, reject) {
        var s = document.createElement('script');
        var ver = window.vtAssetVersion ? ('?v=' + encodeURIComponent(window.vtAssetVersion)) : '';
        s.src = src + ver;
        s.async = true;
        s.onload = resolve;
        s.onerror = function() { reject(new Error('Failed to load ' + src)); };
        document.head.appendChild(s);
      });
    }
    return libCache[src];
  }

  var qrRendered = false;
  var topLayer = shareDialog.querySelector('.top-layer');
  var poster = document.querySelector('#poster');

  shareSelector.addEventListener('click', function(e){
    shareDialog.showModal();
    if (poster) poster.classList.add('hide');
    if (topLayer) topLayer.classList.remove('hide');

    Promise.all([
      loadScriptOnce('/lib/qrcode.js'),
      loadScriptOnce('/lib/html2canvas.js')
    ]).then(function(){
      if (!qrRendered) {
        new QRCode(qrcodeSelector, {
            text: post_object.post_url,
            width: 80,
            height: 80,
            colorDark : "#000000",
            colorLight : "#ffffff",
            correctLevel : QRCode.CorrectLevel.H
        });
        qrRendered = true;
      }

      var copyDom = document.querySelector('.share-card');
      var width = copyDom.offsetWidth;
      var height = copyDom.offsetHeight;
      var canvas = document.createElement("canvas");
      var scale = 1; // 图片缩放
      canvas.width = width * scale;
      canvas.height = height * scale;
      canvas.getContext("2d").scale(scale, scale);
      var opts = {
          scale: scale,
          canvas: canvas,
          width: width,
          height: height
      };
      return html2canvas(copyDom, opts);
    }).then(function(canvas){
      if (!poster) return;
      poster.src = canvas.toDataURL("image/png"); // canvas转base64
      poster.classList.remove('hide');
      if (topLayer) topLayer.classList.add('hide');
    }).catch(function(err){
      console.error('[share-poster]', err);
      if (topLayer) topLayer.classList.add('hide');
    });
  });


  var closeBtn = shareDialog.querySelector('.close-button');
  if (closeBtn) {
    closeBtn.addEventListener('click', function(){
      shareDialog.close();
    });
  }
}


/**
 * 打赏
 */
function coinInit(argument) {
  var coinButton = document.querySelector('.coin');

  var coinDialog = document.querySelector('#coin-dialog');
  if(!coinButton){ return; }
  dialogTools.registerDialog(coinDialog);

  coinButton && coinButton.addEventListener('click', async e=> {
    coinDialog.showModal();
  });
}


/**
 * TOC 目录
 */
function tocInit() {
  var tocButton = document.querySelector('.toc-button');
  if(!tocButton) return;
  tocButton.addEventListener('click', function(e){
    tocButton.parentNode.parentNode.classList.toggle('show');
  });

}





