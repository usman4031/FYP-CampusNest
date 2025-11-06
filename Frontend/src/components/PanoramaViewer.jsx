import React, { useEffect, useRef, useState } from "react";
import * as PANOLENS from "panolens";

const padImageTo2to1 = (imageUrl) => {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "Anonymous";
    img.onload = function () {
      const width = img.width;
      const targetHeight = Math.floor(width / 2);
      if (img.height === targetHeight) {
        // Already 2:1
        resolve(imageUrl);
        return;
      }
      const pad = Math.max(0, targetHeight - img.height);
      const padTop = Math.floor(pad / 2);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, targetHeight);
      ctx.drawImage(img, 0, padTop, width, img.height);
      resolve(canvas.toDataURL("image/jpeg"));
    };
    img.onerror = function () {
      reject("Failed to load image for padding");
    };
    img.src = imageUrl;
  });
};

const PanoramaViewer = ({ imageUrl, style }) => {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const panoramaRef = useRef(null);
  const [error, setError] = useState(null);
  const [paddedUrl, setPaddedUrl] = useState(null);

  useEffect(() => {
    if (!imageUrl || !containerRef.current) return;
    setError(null);
    setPaddedUrl(null);

    // Clean up previous viewer if any
    if (viewerRef.current) {
      viewerRef.current.dispose();
      viewerRef.current = null;
      panoramaRef.current = null;
      if (containerRef.current) containerRef.current.innerHTML = "";
    }

    // Preload image to check aspect ratio and existence, and pad if needed
    const img = new window.Image();
    img.crossOrigin = "Anonymous";
    img.onload = async () => {
      // Check for 2:1 aspect ratio
      if (img.width !== 2 * img.height) {
        try {
          const padded = await padImageTo2to1(imageUrl);
          setPaddedUrl(padded);
        } catch (e) {
          setError("Failed to pad image to 2:1 aspect ratio.");
        }
      } else {
        setPaddedUrl(imageUrl);
      }
    };
    img.onerror = () => {
      setError("Failed to load panorama image. Please check the image URL and CORS settings.");
    };
    img.src = imageUrl;

    return () => {
      if (viewerRef.current) {
        viewerRef.current.dispose();
        viewerRef.current = null;
        panoramaRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [imageUrl]);

  useEffect(() => {
    if (!paddedUrl || !containerRef.current) return;
    // Clean up previous viewer if any
    if (viewerRef.current) {
      viewerRef.current.dispose();
      viewerRef.current = null;
      panoramaRef.current = null;
      if (containerRef.current) containerRef.current.innerHTML = "";
    }
    try {
      panoramaRef.current = new PANOLENS.ImagePanorama(paddedUrl);
      panoramaRef.current.addEventListener('error', () => {
        setError('Failed to load 360 image. Check if the image URL is valid and CORS is allowed.');
      });
      const viewer = new PANOLENS.Viewer({
        container: containerRef.current,
        autoRotate: true,
        autoRotateSpeed: 0.3,
        controlBar: true,
        output: "console",
      });
      viewer.add(panoramaRef.current);
      viewerRef.current = viewer;
    } catch (err) {
      setError('Error initializing panorama viewer.');
    }
    // Cleanup handled in previous effect
  }, [paddedUrl]);

  return (
    <div style={{ width: '100%' }}>
      {error && (
        <div style={{ color: 'red', padding: '10px', textAlign: 'center' }}>
          Error: {error}
        </div>
      )}
      <div
        ref={containerRef}
        style={style || { width: "100%", height: "400px", borderRadius: "12px", overflow: "hidden" }}
      />
    </div>
  );
};

export default PanoramaViewer; 