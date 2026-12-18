<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{{ $program }}</title></head>
<body style="background:#f3f7fb;margin:0;padding:16px;font-family:Arial,sans-serif;color:#183450">
<table role="presentation" align="center" style="width:100%;max-width:580px;background:#fff;border-collapse:collapse">
<tr><td style="padding:24px;background:#103d65;color:white;border-bottom:4px solid #8abb20"><small>Municipalidad de Fray Mamerto Esquiú</small><h1 style="margin:8px 0 0;font-size:24px">{{ $program }}</h1></td></tr>
<tr><td style="padding:24px;font-size:16px;line-height:1.65">
@foreach (preg_split('/\R{2,}/u', $messageBody) as $paragraph)
<p style="margin:0 0 16px">{!! nl2br(e($paragraph)) !!}</p>
@endforeach
<p><a href="{{ $portalUrl }}" style="display:inline-block;background:#103d65;color:white;text-decoration:none;font-weight:bold;padding:10px 16px;border-radius:8px">{{ $buttonLabel }}</a></p>
<p style="font-size:13px;overflow-wrap:anywhere"><a href="{{ $portalUrl }}">{{ $portalUrl }}</a></p>
</td></tr>
<tr><td style="padding:16px 24px;background:#eaf1f6;font-size:13px">Municipalidad de Fray Mamerto Esquiú</td></tr>
</table>
</body>
</html>
