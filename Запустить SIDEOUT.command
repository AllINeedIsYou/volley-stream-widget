#!/bin/zsh
cd -- "${0:A:h}"
python3 server.py
read -k 1 '?Нажмите любую клавишу, чтобы закрыть окно…'
