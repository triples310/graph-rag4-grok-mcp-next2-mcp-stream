"""
MCP Client to test the GraphRAG Chatbot server (streamable HTTP)
"""
import asyncio
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

SERVER_URL = "http://localhost:8001/mcp"

USERNAME = "Deep brown"
QUESTION = "What is the mission?"


async def main():
    print(f"🔗 Connecting to {SERVER_URL} ...")

    async with streamable_http_client(SERVER_URL) as (read_stream, write_stream, _):
        async with ClientSession(read_stream, write_stream) as session:
            # 1. Initialize
            await session.initialize()
            print("✅ Session initialized.\n")

            # 2. get_status
            print("📊 get_status:")
            status_result = await session.call_tool(
                "get_status",
                arguments={"username": USERNAME}
            )
            for content in status_result.content:
                if content.type == "text":
                    print(f"   {content.text}\n")

            # 3. chat
            print(f"💬 chat: {QUESTION}")
            chat_result = await session.call_tool(
                "chat",
                arguments={
                    "username": USERNAME,
                    "question": QUESTION
                }
            )
            for content in chat_result.content:
                if content.type == "text":
                    print(f"   {content.text}\n")

    print("🏁 All tests completed.")


if __name__ == "__main__":
    asyncio.run(main())