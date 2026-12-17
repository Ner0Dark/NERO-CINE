import React, { useEffect, useRef, useState } from 'react';

// Share one observer across all catalog images to reduce work on webOS TV CPUs.
var sharedObserver = null;
var imageCallbacks = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

function getObserver() {
  if (typeof window === 'undefined' || typeof window.IntersectionObserver !== 'function' || !imageCallbacks) return null;
  if (!sharedObserver) {
    sharedObserver = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting || entry.intersectionRatio > 0) {
          var callback = imageCallbacks.get(entry.target);
          if (callback) callback();
          sharedObserver.unobserve(entry.target);
          imageCallbacks.delete(entry.target);
        }
      });
    }, { rootMargin: '420px 0px' });
  }
  return sharedObserver;
}

export function LazyImage(props) {
  var src = props.src;
  var alt = props.alt || '';
  var imageRef = useRef(null);
  var [ready, setReady] = useState(false);

  useEffect(function () {
    setReady(false);
    if (!src || !imageRef.current) return undefined;

    var node = imageRef.current;
    var observer = getObserver();
    // webOS 5 includes IntersectionObserver; older fallback browsers load normally.
    if (!observer) {
      setReady(true);
      return undefined;
    }

    imageCallbacks.set(node, function () { setReady(true); });
    observer.observe(node);
    return function () {
      observer.unobserve(node);
      imageCallbacks.delete(node);
    };
  }, [src]);

  var attributes = Object.assign({}, props);
  delete attributes.src;
  delete attributes.alt;
  return <img ref={imageRef} src={ready ? src : undefined} data-src={ready ? undefined : src}
    alt={alt} loading="lazy" decoding="async" {...attributes} />;
}
