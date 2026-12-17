"""Start the site and room API with Node.js 24."""
import os
from pathlib import Path


if __name__ == "__main__":
    os.execlp("node", "node", str(Path(__file__).with_name("server.mjs")))
