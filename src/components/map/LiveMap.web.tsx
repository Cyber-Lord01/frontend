import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { buildLiveMapHtml } from './liveMapHtml';
import type { LiveMapHandle, LiveMapProps } from './LiveMap.types';

export type { LiveMapHandle, LiveMapPin, LiveMapProps, LiveMapRouteInfo } from './LiveMap.types';

/**
 * Web implementation: real interactive OpenStreetMap (Leaflet) rendered in a sandboxed-origin
 * <iframe srcDoc>. Falls back to the static image if Leaflet / tiles cannot load (offline).
 */
export const LiveMap = forwardRef<LiveMapHandle, LiveMapProps>(function LiveMap(props, ref) {
  const { pins, user, selectedId, routeToPinId, topInset = 0, bottomInset = 0, fallbackImage, style } = props;
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const channel = useRef(`trend_map_${Math.random().toString(36).slice(2)}`).current;
  const srcDoc = useMemo(() => buildLiveMapHtml(channel), [channel]);
  const readyRef = useRef(false);
  const [failed, setFailed] = useState(false);

  const latestProps = useRef(props);
  latestProps.current = props;

  const send = useCallback(
    (msg: Record<string, unknown>) => {
      try {
        iframeRef.current?.contentWindow?.postMessage({ ...msg, channel }, '*');
      } catch {
        // ignore
      }
    },
    [channel]
  );

  const statePayload = useMemo(
    () => ({
      type: 'state',
      pins,
      user: user ?? null,
      selectedId: selectedId ?? null,
      routeToPinId: routeToPinId ?? null,
      padTop: Math.round(topInset),
      padBottom: Math.round(bottomInset),
    }),
    [pins, user, selectedId, routeToPinId, topInset, bottomInset]
  );
  const latestState = useRef(statePayload);
  latestState.current = statePayload;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onMessage = (e: MessageEvent) => {
      const d: any = e.data;
      if (!d || typeof d !== 'object' || d.channel !== channel) return;
      if (d.type === 'ready') {
        readyRef.current = true;
        send(latestState.current);
      } else if (d.type === 'pinPress' && typeof d.id === 'string') {
        latestProps.current.onPinPress?.(d.id);
      } else if (d.type === 'mapPress') {
        latestProps.current.onMapPress?.();
      } else if (d.type === 'route') {
        latestProps.current.onRouteInfo?.(d.info ?? null);
      } else if (d.type === 'error') {
        setFailed(true);
      }
    };
    window.addEventListener('message', onMessage);
    const readyTimeout = setTimeout(() => {
      if (!readyRef.current) setFailed(true);
    }, 15000);
    return () => {
      window.removeEventListener('message', onMessage);
      clearTimeout(readyTimeout);
    };
  }, [channel, send]);

  useEffect(() => {
    if (readyRef.current) send(statePayload);
  }, [statePayload, send]);

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => send({ type: 'zoomIn' }),
      zoomOut: () => send({ type: 'zoomOut' }),
      recenter: (freshUser?: { lat: number; lng: number } | null) =>
        send({ type: 'recenter', user: freshUser ?? undefined }),
    }),
    [send]
  );

  if (failed) {
    return (
      <View style={[StyleSheet.absoluteFill, style]}>
        <Image source={fallbackImage} style={styles.fill} resizeMode="cover" />
      </View>
    );
  }

  return (
    <View style={[StyleSheet.absoluteFill, style]}>
      {React.createElement('iframe', {
        ref: iframeRef,
        srcDoc,
        title: 'TREND live map',
        loading: 'eager',
        referrerPolicy: 'strict-origin-when-cross-origin',
        style: { border: 0, width: '100%', height: '100%', display: 'block', background: '#F2EFE9' },
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
});

export default LiveMap;
