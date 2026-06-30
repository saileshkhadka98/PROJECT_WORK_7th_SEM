from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, Patient, Doctor, Receptionist

# Register your models here.


class PatientAdmin(admin.ModelAdmin):
    def save_model(self, request, obj, form, change):
        if obj.user.role != 'patient':
            from django.contrib import messages
            self.message_user(
                request,
                f"Error: User '{obj.user.username}' has role '{obj.user.role}', not 'patient'. Cannot create patient profile.",
                level=messages.ERROR
            )
            return
        super().save_model(request, obj, form, change)


class DoctorAdmin(admin.ModelAdmin):
    list_display = ['user', 'specialization', 'nmc_registration_number', 'is_available']
    search_fields = ['user__username', 'specialization', 'nmc_registration_number']
    def save_model(self, request, obj, form, change):
        if obj.user.role != 'doctor':
            from django.contrib import messages
            self.message_user(
                request,
                f"Error: User '{obj.user.username}' has role '{obj.user.role}', not 'doctor'. Cannot create doctor profile.",
                level=messages.ERROR
            )
            return
        super().save_model(request, obj, form, change)


class ReceptionistAdmin(admin.ModelAdmin):
    def save_model(self, request, obj, form, change):
        if obj.user.role != 'receptionist':
            from django.contrib import messages
            self.message_user(
                request,
                f"Error: User '{obj.user.username}' has role '{obj.user.role}', not 'receptionist'. Cannot create receptionist profile.",
                level=messages.ERROR
            )
            return
        super().save_model(request, obj, form, change)

class CustomerAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (
        (None, {'fields': ('role',)}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        (None, {'fields': ('role',)}),
    )


admin.site.register(User, CustomerAdmin)
admin.site.register(Patient)
admin.site.register(Doctor)
admin.site.register(Receptionist)

