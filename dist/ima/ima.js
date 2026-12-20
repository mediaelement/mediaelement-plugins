/*!
 * MediaElement.js
 * http://www.mediaelementjs.com/
 *
 * Wrapper that mimics native HTML5 MediaElement (audio and video)
 * using a variety of technologies (pure JavaScript, Flash, iframe)
 *
 * Copyright 2010-2017, John Dyer (http://j.hn/)
 * License: MIT
 *
 */(function(){function r(e,n,t){function o(i,f){if(!n[i]){if(!e[i]){var c="function"==typeof require&&require;if(!f&&c)return c(i,!0);if(u)return u(i,!0);var a=new Error("Cannot find module '"+i+"'");throw a.code="MODULE_NOT_FOUND",a}var p=n[i]={exports:{}};e[i][0].call(p.exports,function(r){var n=e[i][1][r];return o(n||r)},p,p.exports,r,e,n,t)}return n[i].exports}for(var u="function"==typeof require&&require,i=0;i<t.length;i++)o(t[i]);return o}return r})()({1:[function(_dereq_,module,exports){
"use strict";

Object.assign(mejs.MepDefaults, {
  vastTag: "",
  adText: "Advertisement"
});

Object.assign(MediaElementPlayer.prototype, {
  vastTag: "",

  adDisplayContainer: "",

  adsLoader: "",
  adContainer: "",
  player: "",
  media: "",

  eventList: [],
  errorInfo: "",

  adinfo: "",
  controlsOffset: 0,

  isMobile: false,

  buildima: function buildima(player, controls, layers, media) {
    var t = this;
    t.player = player;
    t.layers = layers;
    t.videoEnded = false;
    t.pausedForAd = false;

    t.eventList = [];

    var isNative = media.rendererName !== null && /(native|html5)/i.test(media.rendererName);
    if (!isNative) {
      return false;
    }

    if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
      t.isMobile = true;
    }

    if (!t.options.vastTag) {
      return false;
    }

    t.adContainer = document.createElement("div");
    t.adContainer.classList.add("video-ads");
    t.adContainer.id = player.options.classPrefix + "ads";
    t.adContainer.height = t.player.container.offsetHeight;
    t.adContainer.width = t.player.container.offsetWidth;

    t.layers.appendChild(this.adContainer);

    mejs.Utils.loadScript("https://imasdk.googleapis.com/js/sdkloader/ima3.js").then(function () {
      t.initAd = t.initAd.bind(t);
      t.initAd();
      t.contentEndedListener = function () {
        t.videoEnded = true;
        t.adsLoader.contentComplete();
      };
      t.player.onended = t.contentEndedListener;

      document.getElementById(t.player.id).addEventListener("enteredfullscreen", t.onEnter.bind(t));
      document.getElementById(t.player.id).addEventListener("exitedfullscreen", t.onExit.bind(t));

      t.adsRequest = new google.ima.AdsRequest();
    });
  },

  initAd: function initAd() {
    var t = this;
    if (!t.adDisplayContainer) {
      google.ima.settings.setVpaidMode(google.ima.ImaSdkSettings.VpaidMode.ENABLED);
      google.ima.settings.setDisableCustomPlaybackForIOS10Plus(true);

      t.adDisplayContainer = new google.ima.AdDisplayContainer(t.adContainer, t.player.media);

      t.adDisplayContainer.initialize();

      t.adsLoader = new google.ima.AdsLoader(this.adDisplayContainer);

      t.adsLoader.getSettings().setVpaidMode(google.ima.ImaSdkSettings.VpaidMode.INSECURE);

      t.adsLoader.addEventListener(google.ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED, t.onAdsManagerLoaded.bind(t), false);

      t.adsLoader.addEventListener(google.ima.AdErrorEvent.Type.AD_ERROR, t.onAdError.bind(t), false);

      t.requestAds = t.requestAd.bind(t);
      document.getElementById(t.media.id).addEventListener("play", t.requestAds);
      if (t.player.media.autoplay) {
        t.requestAds();
      }
    }
  },

  requestAd: function requestAd() {
    var t = this;
    t.adsRequest = new google.ima.AdsRequest();

    t.adsRequest.linearAdSlotWidth = t.player.container.offsetWidth;
    t.adsRequest.linearAdSlotHeight = t.player.container.offsetHeight;
    t.adsRequest.nonLinearAdSlotWidth = t.player.container.offsetWidth;
    t.adsRequest.nonLinearAdSlotHeight = t.player.container.offsetHeight;


    if (!t.adsRequest.adTagUrl) {
      document.getElementById(t.media.id).removeEventListener("play", t.requestAds);

      if (!t.options.vastTag) {
        return;
      }
      t.adsRequest.adTagUrl = t.options.vastTag;

      t.adsLoader.requestAds(t.adsRequest);
    }
  },

  onEnter: function onEnter() {},

  onExit: function onExit() {},

  onAdsManagerLoaded: function onAdsManagerLoaded(adsManagerLoadedEvent) {
    var t = this;

    var adsRenderingSettings = new google.ima.AdsRenderingSettings();
    adsRenderingSettings.enablePreloading = true;

    adsRenderingSettings.loadVideoTimeout = 4000;
    adsRenderingSettings.restoreCustomPlaybackStateOnAdBreakComplete = true;
    t.adsManager = adsManagerLoadedEvent.getAdsManager(this.player, adsRenderingSettings);

    if (t.media.muted) {
      t.adsManager.setVolume(0);
    }
    t.adsManager.addEventListener(google.ima.AdErrorEvent.Type.AD_ERROR, t.onAdError.bind(t));

    t.adsManager.addEventListener(google.ima.AdEvent.Type.CONTENT_PAUSE_REQUESTED, t.onContentPauseRequested.bind(t));

    t.adsManager.addEventListener(google.ima.AdEvent.Type.CONTENT_RESUME_REQUESTED, t.onContentResumeRequested.bind(t));

    t.adsManager.addEventListener(google.ima.AdEvent.Type.STARTED, t.onAdStarted.bind(t));

    t.adsManager.addEventListener(google.ima.AdEvent.Type.PAUSED, t.onAdPaused.bind(t));

    t.adsManager.addEventListener(google.ima.AdEvent.Type.ALL_ADS_COMPLETED, t.onContentResumeRequested.bind(t));

    var events = [google.ima.AdEvent.Type.CONTENT_PAUSE_REQUESTED, google.ima.AdEvent.Type.CONTENT_RESUME_REQUESTED, google.ima.AdEvent.Type.CLICK, google.ima.AdEvent.Type.STARTED, google.ima.AdEvent.Type.AD_PROGRESS, google.ima.AdEvent.Type.AD_BUFFERING, google.ima.AdEvent.Type.IMPRESSION, google.ima.AdEvent.Type.PAUSED, google.ima.AdEvent.Type.RESUMED, google.ima.AdEvent.Type.FIRST_QUARTILE, google.ima.AdEvent.Type.MIDPOINT, google.ima.AdEvent.Type.THIRD_QUARTILE, google.ima.AdEvent.Type.COMPLETE, google.ima.AdEvent.Type.DURATION_CHANGE, google.ima.AdEvent.Type.USER_CLOSE, google.ima.AdEvent.Type.LOADED, google.ima.AdEvent.Type.ALL_ADS_COMPLETED, google.ima.AdEvent.Type.SKIPPED, google.ima.AdEvent.Type.LINEAR_CHANGED, google.ima.AdEvent.Type.SKIPPABLE_STATE_CHANGED, google.ima.AdEvent.Type.AD_METADATA, google.ima.AdEvent.Type.AD_BREAK_READY, google.ima.AdEvent.Type.LOG, google.ima.AdEvent.Type.VOLUME_CHANGED, google.ima.AdEvent.Type.VOLUME_MUTED, google.ima.AdEvent.Type.INTERACTION];

    for (var i = 0; i < events.length; i++) {
      t.adsManager.addEventListener(events[i], t.fireEvent.bind(t));
    }

    try {
      t.adsManager.init(t.player.container.offsetWidth, t.player.container.offsetHeight, google.ima.ViewMode.NORMAL);

      t.adsManager.start();
    } catch (adError) {
      if (t.videoEnded == false) {
        t.player.play();
      }
    }
  },

  onAdPaused: function onAdPaused() {},

  onAdStarted: function onAdStarted(adEvent) {
    var t = this;
    t.adinfo = adEvent.getAd();
    if (!this.adinfo.isLinear()) {
      if (t.adinfo.getDuration() == -1) {
        t.controlsOffset = t.controls.offsetHeight;
      } else {
        t.controlsOffset = 0;
        t.timerStart();
      }
    } else {
      t.controlsOffset = 0;
      t.timerStart();
    }

    if (!this.media.muted) {
      t.adsManager.setVolume(0.2);
    }
  },

  onAdError: function onAdError(error) {
    var t = this;
    t.errorInfo = error.getError();
    var event = mejs.Utils.createEvent("adError", t);
    t.container.dispatchEvent(event);

    t.timerStop();

    if (t.adsManager) {
      t.adsManager.destroy();
    }

    if (t.pausedForAd) {
      t.onContentResumeRequested();
    }
  },

  onContentPauseRequested: function onContentPauseRequested() {
    var t = this;
    t.pausedForAd = true;

    t.adContainer.classList.add("mejs__layer");
    t.adContainer.classList.add("mejs__overlay");
    t.controls.classList.add("mejs__offscreen");

    t.player.media.removeEventListener("ended", t.contentEndedListener);
    t.player.pause();
  },

  onContentResumeRequested: function onContentResumeRequested() {
    var t = this;
    t.pausedForAd = false;
    t.adContainer.classList.remove("mejs__layer");
    t.adContainer.classList.remove("mejs__overlay");
    t.controls.classList.remove("mejs__offscreen");

    t.player.media.addEventListener("ended", t.contentEndedListener);

    t.timerStop();
    if (t.videoEnded == false) {
      t.player.play();
    }
  },

  timerStart: function timerStart() {
    var t = this;
    t.timer = setInterval(t.pollTime.bind(t), 200);
  },

  timerStop: function timerStop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = false;
      this.adContainer.removeAttribute("data-badge-text");
    }
  },

  pollTime: function pollTime() {
    if (this.options.adText) {
      var remain = this.adsManager.getRemainingTime();
      if (remain < 0) {
        clearInterval(this.timer);
        this.timer = false;
        this.adContainer.removeAttribute("data-badge-text");
      } else {
        this.adContainer.setAttribute("data-badge-text", this.options.adText + ": " + this.fmtMSS(Math.round(remain)));
      }
    }
  },

  fmtMSS: function fmtMSS(s) {
    return (s - (s %= 60)) / 60 + (9 < s ? ":" : ":0") + s;
  },

  fireEvent: function fireEvent(e) {
    if (e.type == "log") {
      var logInfo = e.getAdData();
      if (logInfo.adError.getErrorCode != undefined) {
        this.errorInfo = e.getAdData().adError;
        var errorEvent = mejs.Utils.createEvent("adError", this);
        this.container.dispatchEvent(errorEvent);
      }
    }
    this.eventList.push(e.type);
    var event = mejs.Utils.createEvent("adEvent", this);
    this.container.dispatchEvent(event);
  },

  getAdType: function getAdType() {
    return this.adinfo.isLinear();
  },

  getAdInfo: function getAdInfo() {
    return this.adinfo;
  },

  getEvent: function getEvent() {
    var i = this.eventList.length - 1;
    return this.eventList[i];
  },

  getErrorInfo: function getErrorInfo() {
    return this.errorInfo;
  }
});

},{}]},{},[1]);
