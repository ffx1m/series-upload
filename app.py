import os
import json
from flask import Flask, render_template, request, jsonify, redirect, url_for
import boto3
from botocore.client import Config
from botocore.exceptions import ClientError

app = Flask(__name__)
CONFIG_FILE = 'config.json'

def load_config():
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    return {
        "endpoint_url": "", "access_key": "", "secret_key": "",
        "bucket_name": "data-series", "public_url": "https://series.film01-thirx.workers.dev"
    }

def save_config(config_data):
    with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
        json.dump(config_data, f, indent=4, ensure_ascii=False)

def get_s3_client():
    config = load_config()
    if not config.get('endpoint_url') or not config.get('access_key') or not config.get('secret_key'):
        return None
    return boto3.client(
        's3',
        endpoint_url=config.get('endpoint_url'),
        aws_access_key_id=config.get('access_key'),
        aws_secret_access_key=config.get('secret_key'),
        config=Config(signature_version='s3v4'),
        region_name='auto'
    )

@app.route('/')
def index():
    return redirect(url_for('series'))

@app.route('/series')
def series():
    return render_template('series.html')

@app.route('/images')
def images():
    return render_template('images.html')

@app.route('/settings', methods=['GET', 'POST'])
def settings():
    if request.method == 'POST':
        data = request.json
        save_config(data)
        return jsonify({"success": True, "message": "บันทึกการตั้งค่าแล้ว"})
    return render_template('settings.html', config=load_config())

# --- API Routes ---

@app.route('/api/folders', methods=['GET'])
def get_folders():
    s3 = get_s3_client()
    if not s3:
        return jsonify({"error": "กรุณาตั้งค่า API ในหน้าตั้งค่าก่อน"}), 400
    config = load_config()
    
    try:
        response = s3.list_objects_v2(Bucket=config['bucket_name'], Prefix='series/', Delimiter='/')
        folders = []
        if 'CommonPrefixes' in response:
            for prefix in response['CommonPrefixes']:
                folder_name = prefix['Prefix'].replace('series/', '').strip('/')
                if folder_name:
                    folders.append(folder_name)
        return jsonify(folders)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/folders', methods=['POST'])
def create_folder():
    s3 = get_s3_client()
    if not s3:
        return jsonify({"error": "ตั้งค่า API ก่อน"}), 400
    data = request.json
    folder_name = data.get('name')
    if not folder_name:
        return jsonify({"error": "ชื่อโฟลเดอร์ห้ามว่าง"}), 400
    
    config = load_config()
    try:
        # Create an empty file to represent the folder
        s3.put_object(Bucket=config['bucket_name'], Key=f'series/{folder_name}/.keep')
        return jsonify({"success": True, "message": f"สร้างโฟลเดอร์ {folder_name} แล้ว"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/folders/<name>', methods=['DELETE'])
def delete_folder(name):
    s3 = get_s3_client()
    if not s3: return jsonify({"error": "ตั้งค่า API ก่อน"}), 400
    config = load_config()
    
    prefix = f'series/{name}/'
    try:
        # Delete all objects under this prefix
        paginator = s3.get_paginator('list_objects_v2')
        pages = paginator.paginate(Bucket=config['bucket_name'], Prefix=prefix)
        
        objects_to_delete = []
        for page in pages:
            if 'Contents' in page:
                for obj in page['Contents']:
                    objects_to_delete.append({'Key': obj['Key']})
        
        if objects_to_delete:
            # Delete in batches of 1000
            for i in range(0, len(objects_to_delete), 1000):
                s3.delete_objects(
                    Bucket=config['bucket_name'],
                    Delete={'Objects': objects_to_delete[i:i+1000]}
                )
        return jsonify({"success": True, "message": "ลบโฟลเดอร์แล้ว"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/folders/<name>', methods=['PUT'])
def rename_folder(name):
    s3 = get_s3_client()
    if not s3: return jsonify({"error": "ตั้งค่า API ก่อน"}), 400
    config = load_config()
    new_name = request.json.get('new_name')
    if not new_name: return jsonify({"error": "ชื่อใหม่ห้ามว่าง"}), 400

    old_prefix = f'series/{name}/'
    new_prefix = f'series/{new_name}/'
    
    try:
        paginator = s3.get_paginator('list_objects_v2')
        pages = paginator.paginate(Bucket=config['bucket_name'], Prefix=old_prefix)
        
        for page in pages:
            if 'Contents' in page:
                for obj in page['Contents']:
                    old_key = obj['Key']
                    new_key = old_key.replace(old_prefix, new_prefix, 1)
                    # Copy to new key
                    s3.copy_object(
                        Bucket=config['bucket_name'],
                        CopySource={'Bucket': config['bucket_name'], 'Key': old_key},
                        Key=new_key
                    )
                    # Delete old key
                    s3.delete_object(Bucket=config['bucket_name'], Key=old_key)
        return jsonify({"success": True, "message": "แก้ไขชื่อโฟลเดอร์แล้ว"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/folders/<name>/subfolders', methods=['GET'])
def get_subfolders(name):
    s3 = get_s3_client()
    if not s3: return jsonify({"error": "ตั้งค่า API ก่อน"}), 400
    config = load_config()
    
    prefix = f'series/{name}/'
    try:
        response = s3.list_objects_v2(Bucket=config['bucket_name'], Prefix=prefix, Delimiter='/')
        subfolders = []
        if 'CommonPrefixes' in response:
            for pref in response['CommonPrefixes']:
                sub_name = pref['Prefix'].replace(prefix, '').strip('/')
                if sub_name:
                    subfolders.append({
                        "name": sub_name,
                        "playlist_url": f"{config['public_url']}/series/{name}/{sub_name}/playlist.m3u8"
                    })
        return jsonify(subfolders)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/folders/<name>/subfolders/<subname>', methods=['DELETE'])
def delete_subfolder(name, subname):
    s3 = get_s3_client()
    if not s3: return jsonify({"error": "ตั้งค่า API ก่อน"}), 400
    config = load_config()
    
    prefix = f'series/{name}/{subname}/'
    try:
        paginator = s3.get_paginator('list_objects_v2')
        pages = paginator.paginate(Bucket=config['bucket_name'], Prefix=prefix)
        
        objects_to_delete = []
        for page in pages:
            if 'Contents' in page:
                for obj in page['Contents']:
                    objects_to_delete.append({'Key': obj['Key']})
        
        if objects_to_delete:
            for i in range(0, len(objects_to_delete), 1000):
                s3.delete_objects(
                    Bucket=config['bucket_name'],
                    Delete={'Objects': objects_to_delete[i:i+1000]}
                )
        return jsonify({"success": True, "message": "ลบข้อมูลแล้ว"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/upload/series', methods=['POST'])
def upload_series():
    s3 = get_s3_client()
    if not s3: return jsonify({"error": "ตั้งค่า API ก่อน"}), 400
    config = load_config()
    
    target_folder = request.form.get('target_folder') # e.g. มังกรคลั่ง
    if not target_folder: return jsonify({"error": "ไม่พบเป้าหมายโฟลเดอร์"}), 400
    
    if 'file' not in request.files:
        return jsonify({"error": "ไม่พบไฟล์"}), 400
        
    file = request.files['file']
    # The client sends the relative path via a custom form field 'path' per file
    path = request.form.get('path') # e.g. 1/playlist.m3u8 or 1/001.ts
    
    if file and path:
        key = f"series/{target_folder}/{path}"
        try:
            content_type = 'application/x-mpegURL' if path.endswith('.m3u8') else 'video/MP2T' if path.endswith('.ts') else file.content_type
            s3.upload_fileobj(
                file,
                config['bucket_name'],
                key,
                ExtraArgs={'ContentType': content_type}
            )
            return jsonify({"success": True})
        except Exception as e:
            return jsonify({"error": str(e)}), 500
    return jsonify({"error": "Upload failed"}), 400

@app.route('/api/upload/image', methods=['POST'])
def upload_image():
    s3 = get_s3_client()
    if not s3: return jsonify({"error": "ตั้งค่า API ก่อน"}), 400
    config = load_config()
    
    if 'file' not in request.files:
        return jsonify({"error": "ไม่พบไฟล์"}), 400
        
    file = request.files['file']
    if file.filename:
        key = f"image/{file.filename}"
        try:
            s3.upload_fileobj(
                file,
                config['bucket_name'],
                key,
                ExtraArgs={'ContentType': file.content_type}
            )
            url = f"{config['public_url']}/{key}"
            return jsonify({"success": True, "url": url})
        except Exception as e:
            return jsonify({"error": str(e)}), 500
    return jsonify({"error": "Upload failed"}), 400

if __name__ == '__main__':
    app.run(debug=True, port=5000)
