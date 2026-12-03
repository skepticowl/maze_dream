@echo off
rem ===========================================================================
rem  Doppio clic: rigenera songs.json dalle canzoni in canzoni\ e pubblica.
rem  Con un .docx come argomento (o trascinandolo sopra questo file) prima
rem  importa da li' le canzoni originali.
rem ===========================================================================
setlocal
cd /d "%~dp0.."

echo.
echo  == Scarico gli aggiornamenti ==
git pull --ff-only || goto :errore

if not "%~1"=="" (
  echo.
  echo  == Importo le originali da %~1 ==
  python tools\importa_docx.py "%~1" || goto :errore
)

echo.
echo  == Rigenero songs.json ==
python tools\build.py || goto :errore

git add -A
git diff --cached --quiet && (
  echo.
  echo  Niente da aggiornare.
  goto :fine
)
git commit -q -m "Canzoni aggiornate %date% %time:~0,5%" || goto :errore

echo.
echo  == Pubblico ==
git push || goto :errore
echo.
echo  Fatto. Il sito si aggiorna in un paio di minuti.
goto :fine

:errore
echo.
echo  Qualcosa e' andato storto: leggi il messaggio qui sopra.

:fine
echo.
pause
