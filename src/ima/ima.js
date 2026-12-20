"use strict";
/**
    IMA SDK plugin for MediaElement.js
    (c) Jaap Marcus 
    
    Adds Ad support via VAST, VPAID JS AND VMAP to Media Elements 
    Incase you want to switch over to IMA remove. Ads, Ads Vpaid and Postroll plugins!
    See docs/ima.md for information   
*/
Object.assign(mejs.MepDefaults, {
  /**
   * URL(s) vastTag to be supplied
   * @type {String}
   * Please note no array's are suported how ever vmap and or waterfall are allowed and supported
   */
  vastTag: "",
  adText: "Advertisement",
});

Object.assign(MediaElementPlayer.prototype, {
  /* Vast tag */
  /**
   * @type {Array}
   */
  vastTag: "",
  /* Div to be created later in code used for ad display */
  adDisplayContainer: "",

  /* Function that loads al the ads */
  adsLoader: "",
  adContainer: "",
  player: "",
  media: "",

  eventList: [],
  errorInfo: "",

  adinfo: "",
  controlsOffset: 0,

  isMobile: false,

  /**
   * Feature constructor.
   *
   * Always has to be prefixed with `build` and the name that will be used in MepDefaults.features list
   * @param {MediaElementPlayer} player
   * @param {HTMLElement} controls
   * @param {HTMLElement} layers
   * @param {HTMLElement} media
   * @param [
   */
  buildima: function (player, controls, layers, media) {
    var t = this;
    t.player = player;
    t.layers = layers;
    t.videoEnded = false;
    t.pausedForAd = false;
    // Must be set per player, an array on the prototype is shared by all players
    t.eventList = [];

    var isNative =
      media.rendererName !== null && /(native|html5)/i.test(media.rendererName);
    if (!isNative) {
      //this plugin doesn't work on non native renders. Only html or native is supported
      return false;
    }

    if (
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        navigator.userAgent
      )
    ) {
      t.isMobile = true;
    }

    //checks if vast tag is set if not cancel execution
    if (!t.options.vastTag) {
      return false;
    }

    //create div
    t.adContainer = document.createElement("div");
    t.adContainer.classList.add("video-ads");
    t.adContainer.id = `${player.options.classPrefix}ads`;
    t.adContainer.height = t.player.container.offsetHeight;
    t.adContainer.width = t.player.container.offsetWidth;

    t.layers.appendChild(this.adContainer);

    mejs.Utils.loadScript(
      "https://imasdk.googleapis.com/js/sdkloader/ima3.js"
    ).then(() => {
      //currently the only way to detect and click event on this player...
      t.initAd = t.initAd.bind(t);
      t.initAd();
      t.contentEndedListener = () => {
        // By default autorewind is set to true causing after ended the video get reset to start t.videoEnded prevents video to be played again
        t.videoEnded = true;
        t.adsLoader.contentComplete();
      };
      t.player.onended = t.contentEndedListener;
      //detect when entering full /exit fullscreen
      document
        .getElementById(t.player.id)
        .addEventListener("enteredfullscreen", t.onEnter.bind(t));
      document
        .getElementById(t.player.id)
        .addEventListener("exitedfullscreen", t.onExit.bind(t));

      //prepare adrequest provide with relevant infot
      // Request video ads.
      t.adsRequest = new google.ima.AdsRequest();
    });
  },
  /* Event Listner when when user clicks on player required for mobile devices to initialize the player
        otherwise failed to start the player due to restrions on autoplay
        @param {event}      
    */
  initAd: function () {
    var t = this;
    if (!t.adDisplayContainer) {
      google.ima.settings.setVpaidMode(
        google.ima.ImaSdkSettings.VpaidMode.ENABLED
      );
      google.ima.settings.setDisableCustomPlaybackForIOS10Plus(true);

      t.adDisplayContainer = new google.ima.AdDisplayContainer(
        t.adContainer,
        t.player.media
      );
      // Must be done as the result of a user action on mobile
      t.adDisplayContainer.initialize();
      // Re-use this AdsLoader instance for the entire lifecycle of your page.
      t.adsLoader = new google.ima.AdsLoader(this.adDisplayContainer);
      // Disable "Secure mode" for Vpaid issue due issues with some vpaid players
      t.adsLoader
        .getSettings()
        .setVpaidMode(google.ima.ImaSdkSettings.VpaidMode.INSECURE);
      //t.player.media.addEventListener('play',t.requestAd.bind(t));
      // Add event listeners
      t.adsLoader.addEventListener(
        google.ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED,
        t.onAdsManagerLoaded.bind(t),
        false
      );

      t.adsLoader.addEventListener(
        google.ima.AdErrorEvent.Type.AD_ERROR,
        t.onAdError.bind(t),
        false
      );

      t.requestAds = t.requestAd.bind(t);
      document
        .getElementById(t.media.id)
        .addEventListener("play", t.requestAds);
      if (t.player.media.autoplay) {
        t.requestAds();
      }
    }
  },

  /**
        Request a new ad from IMA SDK / Adserver    
    */
  requestAd: function () {
    var t = this;
    t.adsRequest = new google.ima.AdsRequest();
    //set current player dimensions
    t.adsRequest.linearAdSlotWidth = t.player.container.offsetWidth;
    t.adsRequest.linearAdSlotHeight = t.player.container.offsetHeight;
    t.adsRequest.nonLinearAdSlotWidth = t.player.container.offsetWidth;
    t.adsRequest.nonLinearAdSlotHeight = t.player.container.offsetHeight;
    //t.adDisplayContainer.setSize(t.player.container.offsetWidth, t.player.container.offsetHeight);

    if (!t.adsRequest.adTagUrl) {
      document
        .getElementById(t.media.id)
        .removeEventListener("play", t.requestAds);
      //request a new ad!
      if (!t.options.vastTag) {
        return;
      }
      t.adsRequest.adTagUrl = t.options.vastTag;

      t.adsLoader.requestAds(t.adsRequest);
    }
  },

  /**
        Fires on Fullscreen Enter
    */
  onEnter: function () {
    //this.adDisplayContainer.setSize(screen.width, screen.height - this.controlsOffset);

    //trows an error unknown why...
  },
  /**
        Fires on Fullscreen Enter
    */
  onExit: function () {
    //this.adDisplayContainer.setSize(this.player.container.offsetWidth, this.player.container.offsetHeight - this.controlsOffset);
  },

  /*
        Loaded when an ad has been found    
        @param {adsManagerLoadedEvent} fired by IMA SDK
    */
  onAdsManagerLoaded: function (adsManagerLoadedEvent) {
    var t = this;

    var adsRenderingSettings = new google.ima.AdsRenderingSettings();
    adsRenderingSettings.enablePreloading = true;
    //load video time out
    adsRenderingSettings.loadVideoTimeout = 4000;
    adsRenderingSettings.restoreCustomPlaybackStateOnAdBreakComplete = true;
    t.adsManager = adsManagerLoadedEvent.getAdsManager(
      this.player,
      adsRenderingSettings
    ); // See API reference
    //contentPlayback
    // Add listeners to the required events.

    if (t.media.muted) {
      t.adsManager.setVolume(0);
    }
    t.adsManager.addEventListener(
      google.ima.AdErrorEvent.Type.AD_ERROR,
      t.onAdError.bind(t)
    );

    t.adsManager.addEventListener(
      google.ima.AdEvent.Type.CONTENT_PAUSE_REQUESTED,
      t.onContentPauseRequested.bind(t)
    );

    t.adsManager.addEventListener(
      google.ima.AdEvent.Type.CONTENT_RESUME_REQUESTED,
      t.onContentResumeRequested.bind(t)
    );

    t.adsManager.addEventListener(
      google.ima.AdEvent.Type.STARTED,
      t.onAdStarted.bind(t)
    );

    t.adsManager.addEventListener(
      google.ima.AdEvent.Type.PAUSED,
      t.onAdPaused.bind(t)
    );

    //bug in Anview player
    t.adsManager.addEventListener(
      google.ima.AdEvent.Type.ALL_ADS_COMPLETED,
      t.onContentResumeRequested.bind(t)
    );

    //required to resize player on load when using non linear ads otherwise ad will cover controls
    var events = [
      google.ima.AdEvent.Type.CONTENT_PAUSE_REQUESTED,
      google.ima.AdEvent.Type.CONTENT_RESUME_REQUESTED,
      google.ima.AdEvent.Type.CLICK,
      google.ima.AdEvent.Type.STARTED,
      google.ima.AdEvent.Type.AD_PROGRESS,
      google.ima.AdEvent.Type.AD_BUFFERING,
      google.ima.AdEvent.Type.IMPRESSION,
      google.ima.AdEvent.Type.PAUSED,
      google.ima.AdEvent.Type.RESUMED,
      google.ima.AdEvent.Type.FIRST_QUARTILE,
      google.ima.AdEvent.Type.MIDPOINT,
      google.ima.AdEvent.Type.THIRD_QUARTILE,
      google.ima.AdEvent.Type.COMPLETE,
      google.ima.AdEvent.Type.DURATION_CHANGE,
      google.ima.AdEvent.Type.USER_CLOSE,
      google.ima.AdEvent.Type.LOADED,
      google.ima.AdEvent.Type.ALL_ADS_COMPLETED,
      google.ima.AdEvent.Type.SKIPPED,
      google.ima.AdEvent.Type.LINEAR_CHANGED,
      google.ima.AdEvent.Type.SKIPPABLE_STATE_CHANGED,
      google.ima.AdEvent.Type.AD_METADATA,
      google.ima.AdEvent.Type.AD_BREAK_READY,
      google.ima.AdEvent.Type.LOG,
      google.ima.AdEvent.Type.VOLUME_CHANGED,
      google.ima.AdEvent.Type.VOLUME_MUTED,
      google.ima.AdEvent.Type.INTERACTION,
    ];

    for (var i = 0; i < events.length; i++) {
      //enable event logging client side
      t.adsManager.addEventListener(events[i], t.fireEvent.bind(t));
    }

    try {
      // Initialize the ads manager. Ad rules playlist will start at this time.
      t.adsManager.init(
        t.player.container.offsetWidth,
        t.player.container.offsetHeight,
        google.ima.ViewMode.NORMAL
      );
      //check if video is muted
      // Call start to show ads. Single video and overlay ads will
      // start at this time; this call will be ignored for ad rules, as ad rules
      // ads start when the adsManager is initialized.
      t.adsManager.start();
    } catch (adError) {
      // An error may be thrown if there was a problem with the VAST response.
      // Play content here, because we won't be getting an ad.
      if (t.videoEnded == false) {
        t.player.play();
      }
    }
  },

  onAdPaused: function () {},
  /* Load when ad is started
    @param {adevent}    
    */
  onAdStarted: function (adEvent) {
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

    //set new banner location
    //t.adDisplayContainer.setSize(t.player.container.offsetWidth, t.player.container.offsetHeight - t.controlsOffset);
    //t.player.media.removeEventListener('play',t.requestAd);
  },

  /* onAdError Callback from IMA when ad error event or advertisment fails to run 
         @param adError Event
     */
  onAdError: function (error) {
    var t = this;
    t.errorInfo = error.getError();
    var event = mejs.Utils.createEvent("adError", t);
    t.container.dispatchEvent(event);

    t.timerStop();
    // Not available when the ad request itself failed
    if (t.adsManager) {
      t.adsManager.destroy();
    }
    // Only resume when the ad paused the video, not when the user did
    if (t.pausedForAd) {
      t.onContentResumeRequested();
    }
  },

  /* When request has send to the player to pause the current video to allow advertisement play an linear ad is shown */
  onContentPauseRequested: function () {
    var t = this;
    t.pausedForAd = true;
    //otherwise it won't hide the play button
    t.adContainer.classList.add("mejs__layer");
    t.adContainer.classList.add("mejs__overlay");
    t.controls.classList.add("mejs__offscreen");

    // This function is where you should setup UI for showing ads (e.g.
    // display ad timer countdown, disable seeking, etc.)
    t.player.media.removeEventListener("ended", t.contentEndedListener);
    t.player.pause();
  },

  /* When ad completed playing resume vide again*/
  onContentResumeRequested: function () {
    var t = this;
    t.pausedForAd = false;
    t.adContainer.classList.remove("mejs__layer");
    t.adContainer.classList.remove("mejs__overlay");
    t.controls.classList.remove("mejs__offscreen");
    // This function is where you should ensure that your UI is ready
    // to play content.
    t.player.media.addEventListener("ended", t.contentEndedListener);
    //remove timer incase of skip
    t.timerStop();
    if (t.videoEnded == false) {
      t.player.play();
    }
  },

  timerStart: function () {
    const t = this;
    t.timer = setInterval(t.pollTime.bind(t), 200);
  },

  timerStop: function () {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = false;
      this.adContainer.removeAttribute("data-badge-text");
    }
  },

  pollTime: function () {
    if (this.options.adText) {
      var remain = this.adsManager.getRemainingTime();
      if (remain < 0) {
        clearInterval(this.timer);
        this.timer = false;
        this.adContainer.removeAttribute("data-badge-text");
      } else {
        this.adContainer.setAttribute(
          "data-badge-text",
          this.options.adText + ": " + this.fmtMSS(Math.round(remain))
        );
      }
    }
  },

  /*
    Rewrite seconds to m:sss
    */
  fmtMSS: function (s) {
    return (s - (s %= 60)) / 60 + (9 < s ? ":" : ":0") + s;
  },
  /*
    FireEvent
    all events are pased trouh here future may be for logging or antything up to you
    Please note the all events in vast tags are allready taken care so those don't need to be fired
    */
  fireEvent: function (e) {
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

  //return ad type
  getAdType: function () {
    return this.adinfo.isLinear();
  },

  //return ad info
  getAdInfo: function () {
    return this.adinfo;
  },

  //return last event
  getEvent: function () {
    var i = this.eventList.length - 1;
    return this.eventList[i];
  },

  //return Error error object
  getErrorInfo: function () {
    return this.errorInfo;
  },
});
