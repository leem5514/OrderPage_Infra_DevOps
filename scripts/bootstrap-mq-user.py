"""일회성 EKS Job: TLS 관리 API로 앱 사용자를 만들고 stock 리소스만 허용한다."""
import base64
import json
import os
import pathlib
import re
import ssl
import sys
import urllib.error
import urllib.request


def main():
    host = os.environ['MQ_HOST']
    if not re.fullmatch(r'[a-z0-9-]+\.mq\.ap-northeast-2\.(amazonaws\.com|on\.aws)', host):
        raise ValueError('Unexpected host')
    admin = pathlib.Path('/credentials/admin_password').read_text()
    password = pathlib.Path('/credentials/app_password').read_text()
    if not re.fullmatch(r'[A-Za-z0-9]{32,64}', password):
        raise ValueError('Unexpected credential format')
    auth = base64.b64encode(('orderadmin:' + admin).encode()).decode()
    # 환경 프록시로 관리자 자격증명이 전달되지 않도록 직접 TLS 연결만 허용한다.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPSHandler(context=ssl.create_default_context()))

    def request(method, route, payload=None, missing_ok=False):
        body = None if payload is None else json.dumps(payload).encode()
        req = urllib.request.Request('https://' + host + route, data=body, method=method,
                                     headers={'Authorization': 'Basic ' + auth, 'Content-Type': 'application/json'})
        try:
            with opener.open(req, timeout=20) as response:
                data = response.read()
                return json.loads(data) if data else None
        except urllib.error.HTTPError as error:
            if missing_ok and error.code == 404:
                return None
            raise RuntimeError('Management API status ' + str(error.code)) from None

    user = request('GET', '/api/users/orderpage_app', missing_ok=True)
    if user is None:
        request('PUT', '/api/users/orderpage_app', {'password': password, 'tags': ''})
    elif user.get('tags'):
        raise RuntimeError('Existing application user has unexpected management tags')
    # 현재 앱이 선언하는 exchange/queue/DLQ만 허용하며 다른 앱의 리소스는 제외한다.
    pattern = r'^stock\.(exchange|decrease\.(queue(\.dlq)?|dlx))$'
    permissions = {key: pattern for key in ('configure', 'write', 'read')}
    request('PUT', '/api/permissions/%2F/orderpage_app', permissions)
    actual = request('GET', '/api/permissions/%2F/orderpage_app')
    if any(actual.get(key) != value for key, value in permissions.items()):
        raise RuntimeError('Permission verification failed')
    print('MQ_APP_PERMISSIONS_OK')


if __name__ == '__main__':
    try:
        main()
    except Exception:
        # 응답 본문/헤더/자격증명/traceback은 Pod 로그에 남기지 않는다.
        print('MQ_BOOTSTRAP_FAILED', file=sys.stderr)
        sys.exit(1)
