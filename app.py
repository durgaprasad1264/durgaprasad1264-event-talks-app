import logging
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
import requests
from bs4 import BeautifulSoup

app = Flask(__name__)
logging.basicConfig(level=logging.INFO)

def fetch_release_notes():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }
    response = requests.get(url, headers=headers, timeout=15)
    response.raise_for_status()
    
    # Parse XML
    root = ET.fromstring(response.content)
    
    # XML namespace map for Atom
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    for entry in root.findall('atom:entry', ns):
        title_el = entry.find('atom:title', ns)
        date = title_el.text.strip() if title_el is not None and title_el.text else "Unknown Date"
        
        updated_el = entry.find('atom:updated', ns)
        updated = updated_el.text.strip() if updated_el is not None and updated_el.text else ""
        
        # Find alternate link
        link = ""
        for link_el in entry.findall('atom:link', ns):
            if link_el.attrib.get('rel') == 'alternate':
                link = link_el.attrib.get('href')
                break
        if not link:
            # Fallback to first link
            link_el = entry.find('atom:link', ns)
            if link_el is not None:
                link = link_el.attrib.get('href')
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        # Parse updates out of content_html
        updates = []
        if content_html:
            soup = BeautifulSoup(content_html, 'html.parser')
            current_type = "Update"
            current_paragraphs = []
            
            for child in soup.contents:
                if child.name == 'h3':
                    if current_paragraphs:
                        updates.append({
                            'type': current_type,
                            'description': ''.join(str(p) for p in current_paragraphs).strip()
                        })
                    current_type = child.get_text().strip()
                    current_paragraphs = []
                elif child.name is not None:
                    current_paragraphs.append(child)
                elif isinstance(child, str) and child.strip():
                    current_paragraphs.append(child)
            
            if current_paragraphs or current_type != "Update":
                updates.append({
                    'type': current_type,
                    'description': ''.join(str(p) for p in current_paragraphs).strip()
                })
        
        # Default to a single general update if parsing yielded nothing
        if not updates:
            updates.append({
                'type': "Update",
                'description': content_html.strip()
            })
            
        entries.append({
            'date': date,
            'updated': updated,
            'url': link,
            'updates': updates
        })
        
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    try:
        notes = fetch_release_notes()
        return jsonify({
            'status': 'success',
            'data': notes
        })
    except Exception as e:
        logging.error(f"Error fetching release notes: {e}", exc_info=True)
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
