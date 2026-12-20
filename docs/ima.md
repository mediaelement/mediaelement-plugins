# IMA

## Overview

This plugin shows ads using the [Google IMA SDK for HTML5](https://developers.google.com/interactive-media-ads/docs/sdks/html5/client-side). It supports VAST, VMAP (pre-, mid- and post-rolls) and VPAID JS ads.

The IMA SDK is loaded automatically from Google's servers, so there is no need to include it in your page.

**NOTES**:
* Use this plugin as a replacement for [Ads](ads.md), [VAST/VPAID](ads-vast.md) and [Postroll](postroll.md). Remove those from the `features` list when using `ima`.
* Only native HTML5 media is supported. The plugin does nothing with other renderers, such as HLS, DASH or YouTube.
* VPAID ads run in the SDK's `INSECURE` mode, which gives them access to your page. Only use ad tags from sources you trust.

## Keyword to use it
```javascript
features: [..., 'ima']
```

## Usage

```html
<link rel="stylesheet" href="/path/to/mediaelementplayer.min.css">
<link rel="stylesheet" href="/path/to/ima.min.css">

<video id="player1" width="640" height="360" controls playsinline>
    <source src="/path/to/media.mp4" type="video/mp4">
</video>

<script src="/path/to/mediaelement-and-player.min.js"></script>
<script src="/path/to/ima.min.js"></script>
<script>
    var player = new MediaElementPlayer('player1', {
        features: ['playpause', 'current', 'progress', 'duration', 'volume', 'fullscreen', 'ima'],
        vastTag: 'https://example.com/vast.xml'
    });
</script>
```

Google provides [sample tags](https://developers.google.com/interactive-media-ads/docs/sdks/html5/client-side/tags) for testing. See also `demo/ima.html`.

## API

Parameter | Type | Default | Description
------ | --------- | ------- | --------
vastTag | string | `''` | URL of the VAST or VMAP tag. Only one URL is accepted; use a VMAP or a waterfall for multiple ads. No ads are shown when empty
adText | string | `'Advertisement'` | Text shown before the remaining time while an ad is playing, e.g. `Advertisement: 0:10`. Set it to an empty string to hide the countdown

## Events

Events are dispatched on the player's container. The player is available as `e.detail.target`.

Event | Description
------ | --------
adEvent | Fired for every IMA SDK event, including frequent ones such as `adProgress`. Use `getEvent()` to find out which one
adError | Fired when an ad fails to load or play. Use `getErrorInfo()` to get the error

```javascript
player.container.addEventListener('adEvent', function (e) {
    console.log(e.detail.target.getEvent());
});

player.container.addEventListener('adError', function (e) {
    var error = e.detail.target.getErrorInfo();
    console.log(error.getErrorCode(), error.getMessage());
});
```

## Methods

Method | Returns | Description
------ | --------- | --------
getEvent() | string | Type of the last IMA SDK event, e.g. `start` or `complete`
getAdInfo() | object | The current [`google.ima.Ad`](https://developers.google.com/interactive-media-ads/docs/sdks/html5/client-side/reference/js/google.ima.Ad). Available once an ad has started
getAdType() | boolean | `true` if the current ad is linear, `false` if it is an overlay. Only call it once an ad has started
getErrorInfo() | object | The last [`google.ima.AdError`](https://developers.google.com/interactive-media-ads/docs/sdks/html5/client-side/reference/js/google.ima.AdError)
