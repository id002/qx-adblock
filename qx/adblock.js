/* Quantumult X rewrite script: block ad RPCs, clear ad-only responses. */
(function () {
  'use strict';

  var DEBUG = false;

  var AD_RPC_MARKERS = [
    'trpc.promotion.adapter.adapter/GetFloatActivity',
    'trpc.flow_pool.gateway.FlowPoolActivity/GetPromotion',
    'trpc.vip_ad_promotion.access_adaptor.Adaptor/VipActivityConfig'
  ];

  var AD_RESPONSE_MARKERS = [
    'InnerAdCommonPromotionEventActivityList'
  ];

  var API_HOST = 'i.video.qq.com';

  function debug(msg) {
    if (DEBUG && typeof console !== 'undefined' && console.log) {
      console.log('[adblock] ' + msg);
    }
  }

  function objTag(v) {
    return Object.prototype.toString.call(v);
  }

  function asBytes(v) {
    if (!v || typeof v === 'string') {
      return null;
    }
    if (objTag(v) === '[object ArrayBuffer]') {
      return new Uint8Array(v);
    }
    if (typeof v.byteLength === 'number' && v.buffer && objTag(v.buffer) === '[object ArrayBuffer]') {
      return new Uint8Array(v.buffer, v.byteOffset || 0, v.byteLength);
    }
    if (typeof v.length === 'number') {
      return new Uint8Array(v);
    }
    return null;
  }

  function latin1(bytes) {
    var out = '';
    var CHUNK = 4096;
    var i;
    var j;
    var end;
    var part;
    for (i = 0; i < bytes.length; i += CHUNK) {
      end = Math.min(i + CHUNK, bytes.length);
      part = [];
      for (j = i; j < end; j++) {
        part.push(bytes[j]);
      }
      out += String.fromCharCode.apply(null, part);
    }
    return out;
  }

  function hostOf(url) {
    var m = /^https?:\/\/([^\/?#:]+)/i.exec(url || '');
    return m ? m[1].toLowerCase() : '';
  }

  function findMarker(text, markers) {
    var i;
    for (i = 0; i < markers.length; i++) {
      if (text.indexOf(markers[i]) !== -1) {
        return markers[i];
      }
    }
    return null;
  }

  function requestText(req) {
    var bytes = asBytes(req && req.bodyBytes);
    if (bytes && bytes.length) {
      return latin1(bytes);
    }
    if (req && typeof req.body === 'string' && req.body) {
      return req.body;
    }
    return '';
  }

  function responseText(res) {
    var bytes = asBytes(res && res.bodyBytes);
    if (bytes && bytes.length) {
      return latin1(bytes);
    }
    if (res && typeof res.body === 'string' && res.body) {
      return res.body;
    }
    return '';
  }

  function onRequest(req) {
    var url = (req && req.url) || '';
    var method = (req && req.method) || '';

    if (hostOf(url) !== API_HOST) {
      return $done({});
    }
    if (method && method.toUpperCase() !== 'POST') {
      return $done({});
    }

    var text = requestText(req);
    if (!text) {
      debug('empty request body');
      return $done({});
    }

    var hit = findMarker(text, AD_RPC_MARKERS);
    if (!hit) {
      return $done({});
    }

    debug('block ' + hit);
    return $done({
      response: {
        status: 200,
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Length': '0'
        },
        body: ''
      }
    });
  }

  function onResponse(req, res) {
    var url = (req && req.url) || '';
    var host = hostOf(url);
    if (host && host !== API_HOST) {
      return $done({});
    }

    var text = responseText(res);
    if (!text) {
      return $done({});
    }

    var hit = findMarker(text, AD_RESPONSE_MARKERS);
    if (!hit) {
      return $done({});
    }

    debug('clear ' + hit);
    return $done({ bodyBytes: new ArrayBuffer(0) });
  }

  function main() {
    var req = (typeof $request !== 'undefined') ? $request : null;
    var res = (typeof $response !== 'undefined') ? $response : null;
    if (res) {
      return onResponse(req, res);
    }
    return onRequest(req);
  }

  try {
    main();
  } catch (e) {
    debug('error: ' + (e && e.message));
    $done({});
  }
})();
