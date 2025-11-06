from flask import Flask, request, send_file, jsonify
import cv2
import numpy as np
import os
from werkzeug.utils import secure_filename
from io import BytesIO
from flask_cors import CORS
import tempfile
import logging

# Configure logging
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)  # Enables CORS so frontend can call backend

UPLOAD_FOLDER = 'uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def crop_black_borders(image):
    """Simple function to crop black borders from stitched image"""
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    _, thresh = cv2.threshold(gray, 1, 255, cv2.THRESH_BINARY)
    
    # Find contours
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    
    if contours:
        # Get the largest contour
        largest_contour = max(contours, key=cv2.contourArea)
        x, y, w, h = cv2.boundingRect(largest_contour)
        
        # Add small padding to avoid cutting important parts
        padding = 5
        x = max(0, x - padding)
        y = max(0, y - padding)
        w = min(image.shape[1] - x, w + 2 * padding)
        h = min(image.shape[0] - y, h + 2 * padding)
        
        return image[y:y+h, x:x+w]
    
    return image

def stitch_video_frames(video_path, mode='PANORAMA', wave_correction=True):
    """Process video frames and return stitched result - optimized version"""
    cap = None
    try:
        logger.info(f"Opening video file: {video_path}")
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            logger.error("Failed to open video file")
            return None, "Error: Could not open video file"
            
        frames = []
        frame_count = 0
        
        # Get video properties
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        fps = cap.get(cv2.CAP_PROP_FPS)
        
        # More thorough sampling - take more frames for better coverage
        sample_interval = max(5, total_frames // 30)  # Take more frequent samples
        max_frames = 30  # Increase max frames for better coverage
        
        logger.info(f"Video stats - Total frames: {total_frames}, FPS: {fps:.1f}, Sampling interval: {sample_interval}")
        
        # Read frames efficiently
        while len(frames) < max_frames:
            ret, frame = cap.read()
            if not ret:
                break
                
            if frame_count % sample_interval == 0:
                frames.append(frame)
            frame_count += 1
            
        logger.info(f"Extracted {len(frames)} frames from {frame_count} total frames")
        
        if len(frames) < 2:
            logger.error("Not enough frames extracted from video")
            return None, "Error: Not enough frames in video"
        
        # Create stitcher - simple and efficient
        logger.info("Creating stitcher...")
        try:
            if mode == 'PANORAMA':
                stitcher = cv2.Stitcher.create(cv2.Stitcher_PANORAMA)
            else:
                stitcher = cv2.Stitcher.create(cv2.Stitcher_SCANS)
        except Exception:
            # Create stitcher instance
            stitcher = cv2.Stitcher.create(cv2.STITCHER_PANORAMA if mode == 'PANORAMA' else cv2.STITCHER_SCANS)
        
        # Configure stitcher for better results but keep it simple
        if hasattr(stitcher, 'setWaveCorrection') and wave_correction:
            stitcher.setWaveCorrection(True)
        
        # Stitch frames
        logger.info("Starting frame stitching...")
        status, stitched = stitcher.stitch(frames)
        
        if status != cv2.Stitcher_OK:
            error_messages = {
                cv2.Stitcher_ERR_NEED_MORE_IMGS: "Not enough images for stitching",
                cv2.Stitcher_ERR_HOMOGRAPHY_EST_FAIL: "Homography estimation failed - images may not have enough overlap",
                cv2.Stitcher_ERR_CAMERA_PARAMS_ADJUST_FAIL: "Camera parameter adjustment failed"
            }
            error_msg = error_messages.get(status, f"Stitching failed with status: {status}")
            logger.error(f"Stitching failed: {error_msg}")
            return None, f"Error: {error_msg}"
        
        # Simple post-processing - just crop black borders
        logger.info("Post-processing result...")
        result = crop_black_borders(stitched)
        
        logger.info("Stitching completed successfully")
        return result, "Success"
        
    except Exception as e:
        logger.exception("Exception in stitch_video_frames:")
        return None, f"Error: {str(e)}"
    finally:
        if cap is not None:
            cap.release()
            logger.info("Video capture released")

@app.route('/api/stitch', methods=['POST'])
def stitch_images():
    """Stitch multiple images - streamlined version"""
    files = request.files.getlist('images')
    if len(files) < 2:
        return jsonify({'error': 'Please upload at least two images for stitching.'}), 400

    images = []
    for file in files:
        try:
            in_memory_file = BytesIO()
            file.save(in_memory_file)
            data = np.frombuffer(in_memory_file.getvalue(), dtype=np.uint8)
            img = cv2.imdecode(data, cv2.IMREAD_COLOR)
            if img is None:
                return jsonify({'error': f'Invalid image file: {file.filename}'}), 400
            images.append(img)
        except Exception as e:
            return jsonify({'error': f'Error processing {file.filename}: {str(e)}'}), 400

    try:
        # Create stitcher
        logger.info("Creating stitcher for image stitching...")
        try:
            stitcher = cv2.Stitcher.create(cv2.Stitcher_PANORAMA)
        except Exception:
            stitcher = cv2.Stitcher.create(cv2.STITCHER_PANORAMA)

        # Stitch images
        logger.info("Stitching images...")
        status, stitched = stitcher.stitch(images)

        if status != cv2.Stitcher_OK:
            error_messages = {
                cv2.Stitcher_ERR_NEED_MORE_IMGS: "Not enough images for stitching",
                cv2.Stitcher_ERR_HOMOGRAPHY_EST_FAIL: "Images don't have enough overlap for stitching", 
                cv2.Stitcher_ERR_CAMERA_PARAMS_ADJUST_FAIL: "Camera parameter adjustment failed"
            }
            error_msg = error_messages.get(status, f"Stitching failed with status: {status}")
            return jsonify({'error': error_msg}), 500

        # Simple post-processing
        result = crop_black_borders(stitched)
        
        # Encode to JPEG with good quality
        encode_param = [int(cv2.IMWRITE_JPEG_QUALITY), 90]
        _, buffer = cv2.imencode('.jpg', result, encode_param)
        
        logger.info("Image stitching completed successfully")
        return send_file(BytesIO(buffer), mimetype='image/jpeg')

    except Exception as e:
        logger.exception("Error in image stitching:")
        return jsonify({'error': f'Image stitching failed: {str(e)}'}), 500

@app.route('/api/process-video', methods=['POST'])
def process_video():
    """Process video for stitching - optimized version"""
    temp_video_path = None
    try:
        if 'video' not in request.files:
            return jsonify({'error': 'No video file uploaded.'}), 400
        
        video_file = request.files['video']
        if not video_file.filename:
            return jsonify({'error': 'No video file selected.'}), 400

        logger.info(f"Processing video: {video_file.filename}")

        # Get parameters
        mode = request.form.get('mode', 'PANORAMA')
        wave_correction = request.form.get('wave_correction', 'true').lower() == 'true'

        logger.info(f"Parameters - Mode: {mode}, Wave Correction: {wave_correction}")

        # Save video to temporary file
        with tempfile.NamedTemporaryFile(delete=False, suffix='.mp4') as temp_video:
            temp_video_path = temp_video.name
            logger.info(f"Saving video to temporary file: {temp_video_path}")
            video_file.save(temp_video_path)
        
        # Process video
        logger.info("Starting video processing...")
        stitched_result, message = stitch_video_frames(
            temp_video_path,
            mode=mode,
            wave_correction=wave_correction
        )

        if stitched_result is None:
            logger.error(f"Video processing failed: {message}")
            return jsonify({'error': message}), 500

        # Convert to JPEG with good quality
        logger.info("Converting result to JPEG...")
        encode_param = [int(cv2.IMWRITE_JPEG_QUALITY), 90]
        _, buffer = cv2.imencode('.jpg', stitched_result, encode_param)
        logger.info("Sending response...")
        
        return send_file(BytesIO(buffer), mimetype='image/jpeg')

    except Exception as e:
        logger.exception("Error in process_video endpoint:")
        return jsonify({'error': f'Video processing failed: {str(e)}'}), 500
        
    finally:
        # Clean up temporary file
        if temp_video_path and os.path.exists(temp_video_path):
            try:
                os.unlink(temp_video_path)
                logger.info("Temporary file cleaned up")
            except Exception as e:
                logger.warning(f"Failed to clean up temporary file: {str(e)}")

if __name__ == '__main__':
    app.run(debug=True, port=5000)