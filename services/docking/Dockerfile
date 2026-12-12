# Dedicated Python 3.11 Molecular Docking Worker for NaturAide (Railway)
# Build context: repository root (.)
# Dockerfile path in Railway service settings: services/docking/Dockerfile

FROM python:3.11-slim-bookworm

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    VINA_BIN=/usr/bin/vina \
    DOCKING_PYTHON=/usr/local/bin/python \
    DOCKING_ARTIFACT_DIR=/data/docking-artifacts \
    DOCKING_TIMEOUT_SECONDS=900 \
    HOST=0.0.0.0 \
    PORT=8080

# Install Linux scientific binaries and runtime libraries required by AutoDock Vina, Open Babel, and RDKit
RUN apt-get update && apt-get install -y --no-install-recommends \
    autodock-vina \
    openbabel \
    libxrender1 \
    libxext6 \
    libexpat1 \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install pinned Python scientific stack + worker MySQL driver
COPY requirements-docking.txt ./requirements-docking.txt
COPY services/docking/requirements-worker.txt ./services/docking/requirements-worker.txt
RUN pip install --upgrade pip \
    && pip install -r services/docking/requirements-worker.txt

# Copy docking worker scripts
COPY services/docking/worker.py ./services/docking/worker.py
COPY services/docking/service.py ./services/docking/service.py

# Prepare persistent volume mount point
RUN mkdir -p /data/docking-artifacts

# Build-time verification of binaries and Python scientific libraries
RUN /usr/bin/vina --version \
    && /usr/bin/obabel -V \
    && python -c "import rdkit, meeko, gemmi, numpy, scipy, PIL, pymysql; print('Scientific stack OK:', rdkit.__version__, meeko.__version__, gemmi.__version__)" \
    && python services/docking/worker.py tools

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
    CMD python -c "import os, urllib.request, sys; r = urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8080\")}/health', timeout=8); sys.exit(0 if r.status == 200 else 1)"

CMD ["python", "services/docking/service.py"]
