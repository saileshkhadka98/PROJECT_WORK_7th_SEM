import requests
from django.conf import settings
import logging

logger = logging.getLogger(__name__)

def initiate_khalti_payment(amount, purchase_order_id, purchase_order_name,
                          customer_info, return_url=None):
    config = settings.KHALTI_CONFIG

    # Validate config
    if not config.get('SECRET_KEY'):
        logger.error("KHALTI_SECRET_KEY not configured")
        return {"error": "Khalti not configured properly"}

    print(f"[Khalti] Using Khalti environment: {settings.KHALTI_ENV}")
    print(f"[Khalti] Khalti URL: {config['INITIATE_URL']}")
    print(f"[Khalti] Secret Key exists: {bool(config.get('SECRET_KEY'))}")

    payload = {
        "return_url": return_url or config['SUCCESS_URL'],
        "website_url": config['WEBSITE_URL'],
        "amount": int(amount * 100),  # Convert to paisa
        "purchase_order_id": str(purchase_order_id),
        "purchase_order_name": purchase_order_name,
        "customer_info": customer_info,
    }

    print(f"[Khalti] Payload amount (paisa): {payload['amount']}")
    print(f"[Khalti] Customer info: {payload['customer_info']}")

    headers = {
        "Authorization": f"Key {config['SECRET_KEY']}",
        "Content-Type": "application/json"
    }

    try:
        logger.info(f"Sending Khalti request to {config['INITIATE_URL']}")
        response = requests.post(config['INITIATE_URL'], json=payload, headers=headers)

        logger.info(f"Khalti response status: {response.status_code}")
        logger.info(f"Khalti response: {response.text}")

        if response.status_code == 200:
            resp_json = response.json()
            print(f"[Khalti] Response JSON: {resp_json}")
            return resp_json
        else:
            error_msg = f"Khalti API error: {response.status_code} - {response.text}"
            logger.error(error_msg)
            return {"error": error_msg, "status_code": response.status_code}
    except Exception as e:
        error_msg = f"Khalti request failed: {str(e)}"
        logger.error(error_msg)
        return {"error": error_msg}