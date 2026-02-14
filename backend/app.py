from flask import Flask, request, jsonify
from flask_cors import CORS
import os
from werkzeug.utils import secure_filename
import tensorflow as tf
import cv2
import numpy as np
import logging

# Setup logging to display information in the console
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

# Setup CORS to allow requests from specified origins
CORS(app, resources={
    r"/*": {
        "origins": ["http://localhost:3000", "http://127.0.0.1:3000", "file://"],
        "methods": ["GET", "POST"],
        "allow_headers": ["Content-Type"]
    }
})

# Application settings
app.config['UPLOAD_FOLDER'] = 'uploads'  # Folder for saving uploaded images
app.config['MAX_CONTENT_LENGTH'] = 10 * 1024 * 1024  # Maximum image size 10MB
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'bmp', 'tiff'}  # Allowed formats

# Create uploads folder if it doesn't exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Global variable for the model
model = None

# Function to load the model
def load_model():
    global model
    try:
        model_path = '../model/cnn_model1.h5'
        if os.path.exists(model_path):
            model = tf.keras.models.load_model(model_path)
            logger.info(f"Model loaded successfully from: {model_path}")
        else:
            logger.warning("Model file not found. Using dummy model.")
    except Exception as e:
        logger.error(f"Error loading model: {e}")

# Function to preprocess the image to fit the model
def preprocess_image(image, target_size=(128, 128)):
    try:
        # Resize the image
        resized_image = cv2.resize(image, target_size)
        
        # Convert BGR to RGB if the image is colored
        if len(resized_image.shape) == 3:
            resized_image = cv2.cvtColor(resized_image, cv2.COLOR_BGR2RGB)
        
        # Normalize values between 0 and 1
        normalized_image = resized_image.astype(np.float32) / 255.0
        
        return normalized_image
    except Exception as e:
        logger.error(f"Error preprocessing image: {e}")
        raise

# Function to check the uploaded file format
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# Function to analyze the image using the real model
def analyze_image_with_model(image_path):
    try:
        # Read the image from the path
        image = cv2.imread(image_path)
        if image is None:
            return {'error': 'Failed to load image'}
        
        # Process the image
        processed_image = preprocess_image(image)
        
        # Add batch dimension to fit the model
        processed_image = np.expand_dims(processed_image, axis=0)
        
        # Predict using the model
        prediction = model.predict(processed_image, verbose=0)
        
        # Interpret the result (reversed)
        confidence = float(prediction[0][0])
        
        # Determine the result based on threshold 0.5 (reversed)
        result = 'fake' if confidence > 0.5 else 'real'
        final_confidence = confidence if result == 'fake' else 1 - confidence
        
        logger.info(f"Image analysis: {result} with confidence {final_confidence:.2f}")
        
        return {
            'prediction': result,
            'confidence': float(final_confidence),
            'raw_score': float(confidence),
            'model_used': 'real',
            'status': 'success'
        }
        
    except Exception as e:
        logger.error(f"Error analyzing image: {e}")
        return {'error': f'Error analyzing image: {str(e)}', 'status': 'error'}

# Add CORS headers after each request
@app.after_request
def after_request(response):
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
    return response

# Home page displaying server status
@app.route('/', methods=['GET'])
def home():
    return jsonify({
        'message': 'Welcome to Real Image Detector Server',
        'status': 'running',
        'model_loaded': model is not None,
        'endpoints': {
            'analyze_image': '/analyze (POST)',
            'server_health': '/health (GET)'
        }
    })

# Server health check
@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'running',
        'model_loaded': model is not None,
        'timestamp': str(np.datetime64('now'))
    })

# Endpoint for image analysis
@app.route('/analyze', methods=['POST', 'OPTIONS'])
def analyze():
    if request.method == 'OPTIONS':
        return jsonify({'status': 'ok'}), 200
        
    try:
        # Check if image file exists
        if 'image' not in request.files:
            return jsonify({'error': 'No image file provided', 'status': 'error'}), 400
        
        file = request.files['image']
        
        # Check if file is selected
        if file.filename == '':
            return jsonify({'error': 'No file selected', 'status': 'error'}), 400
        
        # Validate the file
        if file and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)
            
            logger.info(f"Received image: {filename}")
            
            # Analyze the image
            if model is not None:
                result = analyze_image_with_model(filepath)
            else:
                result = {'error': 'Model not loaded', 'status': 'error'}
            
            # Delete the file after analysis
            try:
                os.remove(filepath)
            except:
                pass
            
            if 'error' in result:
                return jsonify(result), 500
            
            return jsonify(result)
        else:
            return jsonify({'error': 'File type not allowed', 'status': 'error'}), 400
            
    except Exception as e:
        logger.error(f"Request processing error: {e}")
        return jsonify({'error': f'Server error: {str(e)}', 'status': 'error'}), 500

# Check model status
@app.route('/model-status', methods=['GET'])
def model_status():
    return jsonify({
        'model_loaded': model is not None,
        'model_type': 'real' if model is not None else 'none'
    })

# Run the server
if __name__ == '__main__':
    logger.info("Starting Real Image Detector Server...")
    load_model()
    
    logger.info("=" * 50)
    logger.info("Real Image Detector Server is ready!")
    logger.info(f"Model loaded: {model is not None}")
    logger.info("=" * 50)
    
    app.run(debug=True, host='0.0.0.0', port=5000, threaded=True)
