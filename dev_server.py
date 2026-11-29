import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs, urlencode
import os
from dotenv import load_dotenv

load_dotenv()
LICHESS_TOKEN = os.getenv("LICHESS_TOKEN")

LICHESS_MASTERGAME_URL = "https://explorer.lichess.org/masters?"
LICHESS_ONLINEGAME_URL = "https://explorer.lichess.org/lichess?"

WIKIBOOK_URL = "https://en.wikibooks.org/w/api.php?"


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class MyHandler(NoCacheHandler):
    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/opening":
            params = parse_qs(parsed.query)
            print("opening requested in the server!")

            print("1. Original path:", self.path)
            db = params.pop("db", ["0"])[0]
            print("2. Remaining params:", params)
            query = urlencode(params, doseq=True)
            print("3. Encoded query:", query)

            if(db == "1"):
                url = LICHESS_ONLINEGAME_URL + query
            else:
                url = LICHESS_MASTERGAME_URL + query
            
            request = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "ChessOpeningStatistics/1.0",
                    "Accept": "application/json",
                    "Authorization": f"Bearer {LICHESS_TOKEN}"
                }
            )

            print(url)
            
            try:
                with urllib.request.urlopen(request, timeout=10) as response:
                    lichess_data = response.read()

            except urllib.error.HTTPError as e:
                print("Status:", e.code)
                print("Error:", e.read().decode("utf-8"))
                print("Request URL:", url)
                self.send_error(e.code)
                return

            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(lichess_data)
        elif parsed.path == "/api/description":
            title = parse_qs(parsed.query).get("title", [""])[0]
            params = {
                "action": "parse",
                "page": title,
                "format": "json",
                "formatversion": "2"
            }
            query = urlencode(params)

            url = WIKIBOOK_URL + query

            request = urllib.request.Request(
                url,
                headers={"User-Agent": "ChessOpeningStatistics https://github.com/bolinchen-dylan/chess-opening-statistics"}
            )

            with urllib.request.urlopen(request, timeout=10) as response:
                data = response.read()

            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()  
            self.wfile.write(data)
        else:
            super().do_GET()


port = int(os.getenv("PORT", 8080))
server = ThreadingHTTPServer(("0.0.0.0", port), MyHandler)

print(f"Server running on port {port}")
server.serve_forever()