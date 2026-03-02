from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import math
import os
from pathlib import Path

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:5500", "http://localhost:5500"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class Calc(BaseModel):
    a: float
    b: float
    op: str

@app.get("/")
def home():
    return {"status": "API funcionando"}

@app.get("/browse-files")
def browse_files(path: str = None):
    """
    Retorna lista de diretórios e arquivos CSV de um caminho específico.
    Se path for None, retorna o diretório raiz do usuário.
    """
    try:
        if path is None:
            # Diretório home do usuário
            current_path = str(Path.home())
        else:
            current_path = path

        # Validar se o caminho existe
        if not os.path.exists(current_path):
            raise HTTPException(status_code=400, detail="Caminho não existe")

        # Validar se é um diretório
        if not os.path.isdir(current_path):
            raise HTTPException(status_code=400, detail="Caminho não é um diretório")

        items = []

        # Listar itens do diretório
        for item in sorted(os.listdir(current_path)):
            item_path = os.path.join(current_path, item)

            # Pular arquivos ocultos e sistema
            if item.startswith("."):
                continue

            try:
                if os.path.isdir(item_path):
                    items.append({
                        "name": item,
                        "type": "folder",
                        "path": item_path
                    })
                elif item.endswith(".csv"):
                    items.append({
                        "name": item,
                        "type": "file",
                        "path": item_path
                    })
            except PermissionError:
                # Ignorar arquivos sem permissão de leitura
                continue

        return {
            "current_path": current_path,
            "parent_path": os.path.dirname(current_path),
            "items": items
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/calc")
def calcular(data: Calc):
    if data.op == "add":
        return {"resultado": data.a + data.b}
    if data.op == "sub":
        return {"resultado": data.a - data.b}
    if data.op == "mul":
        return {"resultado": data.a * data.b}
    if data.op == "div":
        if data.b == 0:
            raise HTTPException(status_code=400, detail="Divisão por zero")
        return {"resultado": data.a / data.b}
    if data.op == "sqrt":
        if data.a < 0:
            raise HTTPException(status_code=400, detail="Raiz quadrada de número negativo")
        return {"resultado": math.sqrt(data.a)}
    if data.op == "pow":
        return {"resultado": math.pow(data.a, data.b)}

    raise HTTPException(status_code=400, detail="Operação inválida")