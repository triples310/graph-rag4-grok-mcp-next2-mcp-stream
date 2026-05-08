import re
from pathlib import Path
from fastmcp import FastMCP

from build_graph import build_graph_for_user
from chatbot import get_chatbot_response, get_graph, is_graph_populated

mcp = FastMCP("GraphRAG Chatbot")

USER_DB_MAP: dict[str, str] = {}
USERS_FILE = Path("users.json")


def _db_for_user(username: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]", "", username)
    return "user" + cleaned.lower()


def _check_database_exists(db_name: str) -> bool:
    try:
        graph = get_graph(db_name)
        return is_graph_populated(graph)
    except Exception:
        return False


# ========================= TOOL: CHAT =========================

@mcp.tool()
def chat(username: str, question: str) -> dict:
    db_name = _db_for_user(username)
    answer = get_chatbot_response(question, db_name)
    return {"question": question, "answer": answer}


# ========================= TOOL: STATUS =========================

@mcp.tool()
def get_status(username: str) -> dict:
    db_name = _db_for_user(username)
    exists = _check_database_exists(db_name)
    return {
        "username": username,
        "database": db_name,
        "graph_exists": exists,
    }


# ========================= TOOL: BUILD LOCAL =========================

@mcp.tool()
def build_graph(username: str, pdf_path: str) -> dict:
    db_name = _db_for_user(username)
    result = build_graph_for_user(pdf_path, db_name)
    USER_DB_MAP[username] = db_name
    return result


# ========================= RUN =========================

if __name__ == "__main__":
    mcp.run(transport="streamable-http", host="0.0.0.0", port=8001, path="/mcp")