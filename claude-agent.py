
import os
import json
import ast
import operator

from dotenv import load_dotenv
from groq import Groq
from tavily import TavilyClient


# ---------------------------------
# 1. Load API Keys
# ---------------------------------

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
TAVILY_API_KEY = os.getenv("TAVILY_API_KEY")

if not GROQ_API_KEY or not TAVILY_API_KEY:
    raise ValueError("Please check GROQ_API_KEY and TAVILY_API_KEY in your .env file")


# ---------------------------------
# 2. Initialize Clients
# ---------------------------------

client = Groq(api_key=GROQ_API_KEY)

tavily = TavilyClient(api_key=TAVILY_API_KEY)

MODEL = "openai/gpt-oss-120b"


# ---------------------------------
# 3. Web Search Tool
# ---------------------------------

def web_search(query: str):
    """Search the web using Tavily and return relevant results."""

    response = tavily.search(
        query=query,
        search_depth="basic",
        max_results=5
    )

    return json.dumps(response)


# ---------------------------------
# 4. Calculator Tool
# ---------------------------------

def calculate(expression: str):
    """Calculate basic mathematical expressions safely."""

    operators = {
        ast.Add: operator.add,
        ast.Sub: operator.sub,
        ast.Mult: operator.mul,
        ast.Div: operator.truediv,
        ast.FloorDiv: operator.floordiv,
        ast.Mod: operator.mod,
        ast.Pow: operator.pow
    }

    unary_operators = {
        ast.UAdd: operator.pos,
        ast.USub: operator.neg
    }

    def evaluate(node):

        if isinstance(node, ast.Constant):
            if type(node.value) in (int, float):
                return node.value

            raise ValueError("Only numbers are allowed")

        elif isinstance(node, ast.BinOp):
            op_type = type(node.op)

            if op_type not in operators:
                raise ValueError("Unsupported mathematical operator")

            left = evaluate(node.left)
            right = evaluate(node.right)

            if op_type is ast.Pow and abs(right) > 1000:
                raise ValueError("Exponent is too large")

            return operators[op_type](left, right)

        elif isinstance(node, ast.UnaryOp):
            op_type = type(node.op)

            if op_type not in unary_operators:
                raise ValueError("Unsupported unary operator")

            return unary_operators[op_type](evaluate(node.operand))

        else:
            raise ValueError("Invalid mathematical expression")

    try:
        tree = ast.parse(expression, mode="eval")
        result = evaluate(tree.body)
        return str(result)

    except Exception as e:
        return f"Calculation error: {str(e)}"


# ---------------------------------
# 5. Define Tools in Standard Format
# ---------------------------------

tools = [

    {
        "type": "function",
        "function": {
            "name": "web_search",
            "description": "Search the internet using Tavily. Use this tool when the user asks for current information, news, facts, or information that needs web searching.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The search query to search on the web"
                    }
                },
                "required": ["query"],
                "additionalProperties": False
            }
        }
    },

    {
        "type": "function",
        "function": {
            "name": "calculate",
            "description": "Calculate mathematical expressions involving addition, subtraction, multiplication, division, floor division, modulo, powers, and parentheses.",
            "parameters": {
                "type": "object",
                "properties": {
                    "expression": {
                        "type": "string",
                        "description": "Mathematical expression such as 2*2 or (10+5)/3"
                    }
                },
                "required": ["expression"],
                "additionalProperties": False
            }
        }
    }

]


# ---------------------------------
# 6. Tool Mapping
# ---------------------------------

available_functions = {
    "web_search": web_search,
    "calculate": calculate
}


# ---------------------------------
# 7. AI Agent Function
# ---------------------------------

def run_agent(user_query: str):

    messages = [
        {
            "role": "system",
            "content": (
                "You are a helpful AI assistant. "
                "You have access to two tools: web_search and calculate. "
                "Use web_search whenever the user needs information from the internet. "
                "Use calculate whenever the user asks for a mathematical calculation. "
                "You can call multiple tools if needed. "
                "After receiving tool results, provide a clear and helpful final answer. "
                "Do not invent search results or calculation results."
            )
        },
        {
            "role": "user",
            "content": user_query
        }
    ]

    # Initial LLM call
    response = client.chat.completions.create(
        model=MODEL,
        messages=messages,
        tools=tools,
        tool_choice="auto"
    )

    # Handle tool calls
    while response.choices[0].message.tool_calls:

        assistant_message = response.choices[0].message

        messages.append(assistant_message)

        for tool_call in assistant_message.tool_calls:

            function_name = tool_call.function.name

            function_args = json.loads(
                tool_call.function.arguments
            )

            print(f"\nCalling tool: {function_name}")
            print(f"Arguments: {function_args}")

            function_to_call = available_functions.get(function_name)

            if function_to_call is None:
                tool_result = "Error: Unknown tool requested"

            else:
                try:
                    tool_result = function_to_call(**function_args)

                except Exception as e:
                    tool_result = f"Tool execution error: {str(e)}"

            # Send tool result back to LLM
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "content": str(tool_result)
                }
            )

        # Ask LLM to process tool results
        response = client.chat.completions.create(
            model=MODEL,
            messages=messages,
            tools=tools,
            tool_choice="auto"
        )

    return response.choices[0].message.content


# ---------------------------------
# 8. User Input
# ---------------------------------

if __name__ == "__main__":

    print("\n===== GROQ AI AGENT =====")

    user_query = input("\nEnter your query: ")

    answer = run_agent(user_query)

    print("\n===== FINAL ANSWER =====")
    print(answer)
